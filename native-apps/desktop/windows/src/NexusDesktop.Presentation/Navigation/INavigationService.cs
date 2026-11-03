namespace NexusDesktop.Presentation.Navigation;

public interface INavigationService
{
    string? CurrentRoute { get; }

    event EventHandler<string>? Navigated;

    bool NavigateTo(string routeKey, object? parameter = null);
}
