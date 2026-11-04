using System;
using System.Net;
using System.Text.Json;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Application.Configuration;
using NexusDesktop.Domain.Auth;
using NexusDesktop.Infrastructure.Auth;
using NexusDesktop.Presentation.Services;
using NexusDesktop.Presentation.Shell;
using NexusDesktop.Presentation.ViewModels;
using NexusDesktop.Presentation.ViewModels.Pages;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.UI.Dispatching;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Web.WebView2.Core;

namespace NexusDesktop.Client.Views.Pages;

/// <summary>
/// Платформын ажлын муж, WebView2-оор.
/// </summary>
/// <remarks>
/// ViewModel-гүй нь санаатай: энэ хуудсанд төлөв байхгүй — нэг хаяг л ачаална.
///
/// Гүүр (<c>window.GeregeShell</c>) ба navigation allowlist нь
/// <see cref="WorkAreaPolicy"/>, <see cref="ShellScript"/>-ээс — macOS/iOS/Android-тай
/// НЭГ скрипт, НЭГ дүрэм (docs/SHELL_CONTRACT.md §2, §8). Скриптийг ЭХНИЙ
/// навигациас өмнө суулгах ёстой тул <c>Source</c>-ийг XAML/ctor-т биш
/// <c>EnsureCoreWebView2Async</c>-ийн дараа л тавина.
/// </remarks>
public sealed partial class PlatformPage : Page
{
    private readonly Uri _baseUri;
    private readonly WorkAreaPolicy? _policy;
    private readonly ILogger<PlatformPage> _logger;
    private readonly IWebSessionStore _sessions;
    private bool _signedOut;
    private static string? _handedOver;

    public PlatformPage()
    {
        InitializeComponent();

        var options = App.Services.GetRequiredService<IOptions<NexusDesktopOptions>>().Value;
        _logger = App.Services.GetRequiredService<ILogger<PlatformPage>>();
        _sessions = App.Services.GetRequiredService<IWebSessionStore>();
        _baseUri = new Uri(options.Backend.BaseUrl, UriKind.Absolute);
        _policy = WorkAreaPolicy.Create(options.Backend.BaseUrl);
        if (_policy is null)
        {
            // https, эсвэл loopback дээрх http л (§8.5). Бусад хаягийг ачаалахгүй.
            _logger.LogWarning("Work area not loaded: Backend.BaseUrl is not an https (or loopback http) origin");
            return;
        }
        Loaded += OnLoaded;
        Unloaded += (_, _) => _sessions.Changed -= OnSessionChanged;
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        Loaded -= OnLoaded;
        var policy = _policy!;
        try
        {
            await Work.EnsureCoreWebView2Async();
            var core = Work.CoreWebView2;
#if !DEBUG
            // F12 / «Inspect» would show the HttpOnly session cookie.
            core.Settings.AreDevToolsEnabled = false;
#endif
            // No `GeregeShell/…` line token: the desktop app is «Nexus Work», the web
            // app in full; the web knows it by the bridge's formFactor.

            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                ShellScript.Source(ShellManifest.WindowsDesktop, "desktop", policy.OwnOrigin));

            core.NavigationStarting += (_, args) =>
                Apply(policy.Decide(args.Uri, NavigationKind.MainFrame), args.Uri, cancel => args.Cancel = cancel);
            // Дэд frame (iframe) нь http(s) ачаална, гэхдээ ЮУ Ч гадагш нээхгүй.
            core.FrameNavigationStarting += (_, args) =>
                args.Cancel = policy.Decide(args.Uri, NavigationKind.SubFrame) != NavigationDecision.Allow;
            // §1a: хоёр дахь webview хэзээ ч үүсэхгүй.
            core.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                Apply(policy.Decide(args.Uri, NavigationKind.NewWindow), args.Uri, _ => { });
            };
            // The app is Work: the web's `/login` is never shown inside it.
            // Landing there means the person is signed out (or the session
            // ended), so the app's own sign-in takes over. Watched on the URL:
            // the web's router moves by pushState, which SourceChanged sees and
            // NavigationStarting does not.
            core.SourceChanged += (sender, _) => WatchForSignOut(sender.Source);
            core.HistoryChanged += (sender, _) => WatchForSignOut(sender.Source);
            core.WebMessageReceived += (sender, args) =>
            {
                // WebMessageReceived нь зөвхөн top-level баримтынх; эх сурвалж
                // ба одоогийн хаяг хоёулаа ӨӨРИЙН origin байх ёстой (§8.1).
                if (!policy.AcceptsBridgeMessage(args.Source) || !policy.AcceptsBridgeMessage(sender.Source))
                {
                    return;
                }
                if (ShellRequest.Parse(args.WebMessageAsJson) is { } request)
                {
                    HandleBridgeRequest(sender, request);
                }
            };

            HandOverSession(core);
            _sessions.Changed += OnSessionChanged;

            // «Work» (/work) is where this app starts — the platform's own path, on its own origin.
            // After the sign-in widget's «Байгууллага», /work?found=1 (LoginViewModel.TakeWorkPath).
            Work.Source = new Uri(_baseUri, LoginViewModel.TakeWorkPath());
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Work area WebView2 failed to initialize");
        }
    }

    private void WatchForSignOut(string source)
    {
        // Only our own origin's `/login`: an allowed auth origin's page is not
        // the web signing out, and `/` is reached by in-app links (404 «Home»,
        // join) — a real web sign-out hands back through `auth.reLogin`.
        if (_signedOut
            || !Uri.TryCreate(source, UriKind.Absolute, out var url)
            || WebOrigin.Parse(source) != _policy!.OwnOrigin
            || url.AbsolutePath != "/login")
        {
            return;
        }
        _signedOut = true;
        // The same path as the bridge's `auth.reLogin`.
        SignOut();
    }

    /// The native sign-in is the work area's only one (docs/SHELL_CONTRACT.md,
    /// «Native нэвтрэлт ажлын мужид хэрхэн хүрэх вэ»): the poll's
    /// `session_token` cookie goes into the webview's store as the server sent
    /// it (HttpOnly, Secure, SameSite, expiry kept) — once per sign-in, so a
    /// cookie the web later replaces (a tenant switch) is not put back over it
    /// when the page is entered again.
    // ponytail: "once" is per process — after a restart the saved sign-in's
    // cookie is handed over again; mark it handed over in the vault if the web
    // starts rotating session_token.
    private void HandOverSession(CoreWebView2 core)
    {
        var header = App.Services.GetRequiredService<IWebSessionStore>().Current?.WorkAreaCookie;
        if (string.IsNullOrEmpty(header) || header == _handedOver)
        {
            return;
        }
        try
        {
            var jar = new CookieContainer();
            jar.SetCookies(_baseUri, header);
            foreach (Cookie received in jar.GetCookies(_baseUri))
            {
                // WinUI's WebView2 has no CreateCookieWithSystemNetCookie (WPF/WinForms only):
                // build it from the parts, keeping what the server said about it.
                var cookie = core.CookieManager.CreateCookie(received.Name, received.Value, received.Domain, received.Path);
                cookie.IsHttpOnly = received.HttpOnly;
                cookie.IsSecure = received.Secure;
                if (received.Expires != DateTime.MinValue)
                {
                    cookie.Expires = new DateTimeOffset(received.Expires.ToUniversalTime()).ToUnixTimeSeconds();
                }
                cookie.SameSite = SameSiteOf(header);
                core.CookieManager.AddOrUpdateCookie(cookie);
            }
            _handedOver = header;
        }
        catch (CookieException ex)
        {
            _logger.LogWarning(ex, "Work area session cookie could not be read");
        }
    }

    private static CoreWebView2CookieSameSiteKind SameSiteOf(string setCookie) =>
        setCookie.Contains("samesite=strict", StringComparison.OrdinalIgnoreCase) ? CoreWebView2CookieSameSiteKind.Strict
        : setCookie.Contains("samesite=none", StringComparison.OrdinalIgnoreCase) ? CoreWebView2CookieSameSiteKind.None
        : CoreWebView2CookieSameSiteKind.Lax;

    /// Signs the work area out with the app: a webview left signed in would
    /// show the next person the previous one's work.
    private void SignOut()
    {
        ForgetSessionCookie();
        App.Services.GetRequiredService<ShellViewModel>().RequestLogout();
    }

    /// Any sign-out — the idle lock's too, which happens off the UI thread —
    /// drops the cookie before the shell leaves this page.
    private void OnSessionChanged(object? sender, WebSession? session)
    {
        if (session is null)
        {
            DispatcherQueue.TryEnqueue(DispatcherQueuePriority.High, ForgetSessionCookie);
        }
    }

    private void ForgetSessionCookie()
    {
        try
        {
            Work.CoreWebView2?.CookieManager.DeleteCookies(
                CitizenAuthService.WorkAreaCookieName, _baseUri.GetLeftPart(UriPartial.Authority));
        }
        catch (Exception ex)
        {
            // Best-effort: a webview already closed has nothing to forget, and
            // the server session is ended by the sign-out itself.
            _logger.LogDebug(ex, "Work area session cookie not deleted");
        }
    }

    private static void Apply(NavigationDecision decision, string url, Action<bool> setCancel)
    {
        switch (decision)
        {
            case NavigationDecision.Allow:
                setCancel(false);
                break;
            case NavigationDecision.OpenExternally:
                setCancel(true);
                _ = Windows.System.Launcher.LaunchUriAsync(new Uri(url));
                break;
            default:
                setCancel(true);
                break;
        }
    }

    private void HandleBridgeRequest(CoreWebView2 core, ShellRequest request)
    {
        if (!ShellManifest.WindowsDesktop.Handles(request.Method))
        {
            _ = core.ExecuteScriptAsync(ShellScript.Reject(request.Id, "Unsupported method: " + request.Method));
            return;
        }

        switch (request.Method)
        {
            case "external.open":
                var url = request.GetString("url");
                if (url is null || !WorkAreaPolicy.CanOpenExternally(url))
                {
                    _ = core.ExecuteScriptAsync(ShellScript.Reject(request.Id, "URL scheme not allowed"));
                    return;
                }
                _ = Windows.System.Launcher.LaunchUriAsync(new Uri(url));
                Resolve(core, request.Id, "null");
                break;

            case "menu.changed":
                // Цэсийг ажлын муж өөрөө зурдаг; native rail байхгүй.
                Resolve(core, request.Id, "null");
                break;

            case "auth.reLogin":
                // Эхлээд хариулна: гарсны дараа энэ хуудас Frame-ээс гарна.
                Resolve(core, request.Id, "null");
                SignOut();
                break;

            case "device.identity":
                var app = App.Services.GetRequiredService<ILocalizationService>().GetString("App_Title");
                Resolve(core, request.Id, JsonSerializer.Serialize(new { platform = "windows", form_factor = "desktop", app }));
                break;

            default:
                _ = core.ExecuteScriptAsync(ShellScript.Reject(request.Id, "Unsupported method: " + request.Method));
                break;
        }
    }

    private static void Resolve(CoreWebView2 core, string id, string valueJson) =>
        _ = core.ExecuteScriptAsync(ShellScript.ResolveCall(id, ok: true, valueJson));
}
