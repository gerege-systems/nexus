using System;
using System.Text.Json;
using NexusGeregeDesktop.Application.Configuration;
using NexusGeregeDesktop.Presentation.Navigation;
using NexusGeregeDesktop.Presentation.Services;
using NexusGeregeDesktop.Presentation.Shell;
using NexusGeregeDesktop.Presentation.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Web.WebView2.Core;

namespace NexusGeregeDesktop.Client.Views.Pages;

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

    public PlatformPage()
    {
        InitializeComponent();

        var options = App.Services.GetRequiredService<IOptions<NexusGeregeDesktopOptions>>().Value;
        _logger = App.Services.GetRequiredService<ILogger<PlatformPage>>();
        _baseUri = new Uri(options.Backend.BaseUrl, UriKind.Absolute);
        _policy = WorkAreaPolicy.Create(options.Backend.BaseUrl);
        if (_policy is null)
        {
            // https, эсвэл loopback дээрх http л (§8.5). Бусад хаягийг ачаалахгүй.
            _logger.LogWarning("Work area not loaded: Backend.BaseUrl is not an https (or loopback http) origin");
            return;
        }
        Loaded += OnLoaded;
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        Loaded -= OnLoaded;
        var policy = _policy!;
        try
        {
            await Work.EnsureCoreWebView2Async();
            var core = Work.CoreWebView2;
            // Шугамыг вэб host-оос биш UA-гаас уншина (frontend/src/shell/device-line.ts):
            // бүх клиент нэг гарал дээр. Системийн UA-г дарахгүй, нэмнэ.
            core.Settings.UserAgent += " GeregeShell/desktop";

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

            Work.Source = _baseUri;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Work area WebView2 failed to initialize");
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
                // Цэсийг ажлын муж өөрөө зурдаг; rail нь native цэснээс баригдана.
                Resolve(core, request.Id, "null");
                break;

            case "shell.openPane":
                var route = request.GetString("pane") switch
                {
                    "settings" => NavigationRoutes.Settings,
                    "work" => NavigationRoutes.Platform,
                    _ => null,
                };
                if (route is null)
                {
                    _ = core.ExecuteScriptAsync(ShellScript.Reject(request.Id, "Unknown pane"));
                    return;
                }
                Resolve(core, request.Id, "null");
                App.Services.GetRequiredService<INavigationService>().NavigateTo(route);
                break;

            case "auth.reLogin":
                // Эхлээд хариулна: гарсны дараа энэ хуудас Frame-ээс гарна.
                Resolve(core, request.Id, "null");
                App.Services.GetRequiredService<ShellViewModel>().RequestLogout();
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
