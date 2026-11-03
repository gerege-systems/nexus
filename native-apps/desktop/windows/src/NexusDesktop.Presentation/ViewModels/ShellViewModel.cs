using NexusDesktop.Application.Abstractions;
using NexusDesktop.Presentation.Navigation;
using NexusDesktop.Presentation.Services;

namespace NexusDesktop.Presentation.ViewModels;

/// <summary>
/// Picks the window's one page: Login before sign-in, the work area
/// (Platform) once a web-session bearer exists. No rail, no menu — the
/// work area's sidebar, tasks and account menu are the web's.
/// </summary>
public sealed class ShellViewModel
{
    private readonly INavigationService _navigation;
    private readonly ICitizenAuthService _auth;
    private readonly IWebSessionStore _sessions;
    private readonly IUiDispatcher _ui;
    private bool _isAuthenticated;

    public ShellViewModel(
        INavigationService navigation,
        ICitizenAuthService auth,
        IWebSessionStore sessions,
        IUiDispatcher ui)
    {
        _navigation = navigation;
        _auth = auth;
        _sessions = sessions;
        _ui = ui;
        _isAuthenticated = _sessions.Current is not null;

        _sessions.Changed += (_, session) =>
        {
            // WebSessionStore.SaveAsync / ClearAsync finish their internal
            // awaits with ConfigureAwait(false), so this handler runs on a
            // thread-pool continuation; Frame.Navigate is UI-thread only
            // (off it, NavigateTo silently no-ops and the citizen stays on Login).
            _ui.Post(() =>
            {
                var next = session is not null;
                if (next == _isAuthenticated) return;
                _isAuthenticated = next;
                _navigation.NavigateTo(next ? NavigationRoutes.Platform : NavigationRoutes.Login);
            });
        };
    }

    /// <summary>
    /// The work area's <c>auth.reLogin</c> (SHELL_CONTRACT §5): clear the
    /// session and return to Login.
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
        _ui.Post(() => _navigation.NavigateTo(NavigationRoutes.Login));
    }

    public async void NavigateToInitial()
    {
        // IWebSessionStore lazy-loads from the DPAPI vault on first access;
        // without this the saved sign-in would not be seen at startup.
        try { await _sessions.LoadAsync().ConfigureAwait(true); }
        catch { /* worst case the citizen signs in again */ }

        _isAuthenticated = _sessions.Current is not null;
        _navigation.NavigateTo(_isAuthenticated ? NavigationRoutes.Platform : NavigationRoutes.Login);
    }
}
