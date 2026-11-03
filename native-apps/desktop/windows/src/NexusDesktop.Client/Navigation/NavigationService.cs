using NexusDesktop.Client.Views.Pages;
using NexusDesktop.Presentation.Navigation;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media.Animation;

namespace NexusDesktop.Client.Navigation;

public sealed class NavigationService : INavigationService
{
    private readonly Dictionary<string, Type> _routes = new(StringComparer.Ordinal)
    {
        [NavigationRoutes.Login]         = typeof(LoginPage),
        [NavigationRoutes.Platform]      = typeof(PlatformPage),
    };

    private Frame? _frame;
    private string? _currentRoute;

    public string? CurrentRoute => _currentRoute;

    public event EventHandler<string>? Navigated;

    public void AttachFrame(Frame frame)
    {
        ArgumentNullException.ThrowIfNull(frame);
        _frame = frame;
    }

    public bool NavigateTo(string routeKey, object? parameter = null)
    {
        if (_frame is null)
        {
            return false;
        }
        if (!_routes.TryGetValue(routeKey, out var pageType))
        {
            return false;
        }
        if (routeKey == _currentRoute)
        {
            return true;
        }

        var ok = _frame.Navigate(pageType, parameter, new EntranceNavigationTransitionInfo());
        if (ok)
        {
            _currentRoute = routeKey;
            Navigated?.Invoke(this, routeKey);
        }
        return ok;
    }
}
