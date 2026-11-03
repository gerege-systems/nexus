using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using NexusGeregeDesktop.Application.Abstractions;
using NexusGeregeDesktop.Presentation.Navigation;
using NexusGeregeDesktop.Presentation.Services;

namespace NexusGeregeDesktop.Presentation.ViewModels;

public partial class ShellViewModel : ObservableObject
{
    // Segoe Fluent Icons codepoints (FontIcon.Glyph string).
    private const string GlyphLogin = "";      // Contact2 / sign-in

    // Sentinel "route" used only inside the nav — never navigated to as
    // a page. OnSelectedItemChanged intercepts it and runs the logout
    // flow instead of telling NavigationService to push a page.
    public const string LogoutSentinelRoute = "__logout__";

    private readonly INavigationService _navigation;
    private readonly ILocalizationService _l10n;
    private readonly ICitizenAuthService _auth;
    private readonly IWebSessionStore _sessions;
    private readonly IUiDispatcher _ui;

    public ShellViewModel(
        INavigationService navigation,
        ILocalizationService l10n,
        ICitizenAuthService auth,
        IWebSessionStore sessions,
        IUiDispatcher ui)
    {
        _navigation = navigation;
        _l10n = l10n;
        _auth = auth;
        _sessions = sessions;
        _ui = ui;

        // Auth state picks the one route: Login before sign-in, the work
        // area (Platform) once a web-session bearer exists. There is no
        // rail — MenuItems only keeps route selection in step.
        _isAuthenticated = _sessions.Current is not null;
        AppTitle = _l10n.GetString("App_Title");
        MenuItems = BuildMenu();
        FooterItems = BuildFooter();
        _selectedItem = MenuItems[0];

        _sessions.Changed += (_, session) =>
        {
            // WebSessionStore.SaveAsync / ClearAsync finish their
            // internal awaits with ConfigureAwait(false), so this
            // handler runs on a thread-pool continuation. Setting
            // SelectedItem fires OnSelectedItemChanged → _navigation
            // .NavigateTo, which calls Frame.Navigate — STA-bound to
            // the UI thread. Without this _ui.Post, NavigateTo
            // silently no-ops and the citizen stays stuck on the
            // Login page despite the rail correctly switching to
            // its post-auth menu.
            _ui.Post(() =>
            {
                var next = session is not null;
                if (next == IsAuthenticated) return;
                IsAuthenticated = next;
                MenuItems = BuildMenu();
                FooterItems = BuildFooter();
                var fallback = MenuItems.Count > 0 ? MenuItems[0] : null;
                if (fallback is not null) SelectedItem = fallback;
            });
        };

        _l10n.CultureChanged += (_, _) =>
        {
            AppTitle = _l10n.GetString("App_Title");
            MenuItems = BuildMenu();
            FooterItems = BuildFooter();
            // Selection may have rebuilt with a different item identity;
            // pick the new one matching the current route. No fallback: a
            // language change on Settings (no menu entry) must not leave it.
            var current = _navigation.CurrentRoute;
            var match = MenuItems.Concat(FooterItems).FirstOrDefault(m => m.Route == current);
            if (match is not null) SelectedItem = match;
        };

        _navigation.Navigated += (_, route) =>
        {
            var match = MenuItems.Concat(FooterItems).FirstOrDefault(m => m.Route == route);
            if (match is not null && !ReferenceEquals(match, SelectedItem))
            {
                SelectedItem = match;
            }
        };
    }

    [ObservableProperty]
    private string _appTitle = string.Empty;

    [ObservableProperty]
    private IReadOnlyList<MenuItem> _menuItems = Array.Empty<MenuItem>();

    [ObservableProperty]
    private IReadOnlyList<MenuItem> _footerItems = Array.Empty<MenuItem>();

    [ObservableProperty]
    private MenuItem _selectedItem;

    [ObservableProperty]
    private bool _isAuthenticated;

    partial void OnSelectedItemChanged(MenuItem value)
    {
        if (value is null)
        {
            return;
        }
        // Special-case the logout sentinel: clear the session via the
        // citizen auth service, drop the cached web session, then push
        // the user back to the Login page. We do NOT call NavigateTo on
        // the sentinel route — there's no Page for it.
        if (value.Route == LogoutSentinelRoute)
        {
            _ = LogoutAndReturnAsync();
            return;
        }
        if (value.Route != _navigation.CurrentRoute)
        {
            _navigation.NavigateTo(value.Route);
        }
    }

    /// <summary>
    /// The work area's <c>auth.reLogin</c> (SHELL_CONTRACT §5): the same path as
    /// the rail's Logout entry — clear the session and return to Login.
    /// </summary>
    public void RequestLogout() => _ = LogoutAndReturnAsync();

    private async Task LogoutAndReturnAsync()
    {
        try
        {
            await _auth.LogoutAsync(CancellationToken.None).ConfigureAwait(false);
            await _sessions.ClearAsync(CancellationToken.None).ConfigureAwait(false);
        }
        catch { /* logout is best-effort; we still want to return to Login */ }
        // The awaits above end on a thread-pool continuation; Frame.Navigate
        // is UI-thread only.
        _ui.Post(() =>
        {
            _navigation.NavigateTo(NavigationRoutes.Login);
            var loginItem = MenuItems.Concat(FooterItems).FirstOrDefault(m => m.Route == NavigationRoutes.Login);
            if (loginItem is not null)
            {
                SelectedItem = loginItem;
            }
        });
    }

    [RelayCommand(CanExecute = nameof(CanGoBack))]
    private void GoBack() => _navigation.GoBack();

    private bool CanGoBack() => _navigation.CanGoBack;

    public async void NavigateToInitial()
    {
        // IWebSessionStore lazy-loads from the DPAPI vault on first
        // access — without this prime call IsAuthenticated would
        // start false even when a valid session exists, and the user
        // would see a "Login" rail flash before LoadAsync completed.
        try { await _sessions.LoadAsync().ConfigureAwait(true); }
        catch { /* worst case the rail looks unauth until first action */ }

        if (_sessions.Current is not null && !IsAuthenticated)
        {
            IsAuthenticated = true;
            MenuItems = BuildMenu();
            FooterItems = BuildFooter();
            SelectedItem = MenuItems.Count > 0 ? MenuItems[0] : SelectedItem;
        }

        // First-paint route depends on auth state. Without a web
        // session bearer there's no Home / Dashboard data to render,
        // so dropping the citizen straight onto Login is the only
        // sensible affordance.
        _navigation.NavigateTo(IsAuthenticated ? NavigationRoutes.Platform : NavigationRoutes.Login);
    }

    private IReadOnlyList<MenuItem> BuildMenu()
    {
        // Pre-auth: Login only. The work area appears once a web-session
        // bearer is in IWebSessionStore.
        if (!IsAuthenticated)
        {
            return new[]
            {
                new MenuItem(NavigationRoutes.Login, _l10n.GetString("Nav_Login"), GlyphLogin),
            };
        }
        // The window is the web's Work (macOS 6b0027d): no native rail, the
        // work area alone. Its own sidebar, tasks and account menu are the web's.
        return new[]
        {
            new MenuItem(NavigationRoutes.Platform, _l10n.GetString("Nav_Platform"), ""),
        };
    }

    // No rail, so no footer: Settings opens from the work area
    // (`shell.openPane settings`), sign-out is the web's (`auth.reLogin`,
    // or the work area landing on `/` or `/login`).
    private static IReadOnlyList<MenuItem> BuildFooter() => Array.Empty<MenuItem>();
}

public sealed record MenuItem(string Route, string Label, string IconGlyph);
