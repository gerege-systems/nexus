using NexusGeregeDesktop.Client.Navigation;
using NexusGeregeDesktop.Client.Services;
using NexusGeregeDesktop.Presentation.Navigation;
using NexusGeregeDesktop.Presentation.Services;
using NexusGeregeDesktop.Presentation.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace NexusGeregeDesktop.Client;

public sealed partial class MainWindow : Window
{
    private readonly ShellViewModel _shell;
    private readonly NavigationService _navigation;

    public MainWindow()
    {
        InitializeComponent();

        ExtendsContentIntoTitleBar = true;
        SetTitleBar(AppTitleBar);
        AppWindow.SetIcon("Assets\\AppIcon.ico");

        if (Content is FrameworkElement root)
        {
            var theme = App.Services.GetRequiredService<IThemeService>();
            if (theme is ThemeService impl)
            {
                impl.ApplyToRoot(root);
            }
        }

        _shell = App.Services.GetRequiredService<ShellViewModel>();
        _navigation = (NavigationService)App.Services.GetRequiredService<INavigationService>();
        _navigation.AttachFrame(ContentFrame);

        // No rail: the only way off the work area is Settings (from the web's
        // `shell.openPane`), and the title bar's back button returns from it.
        _navigation.Navigated += (_, route) => AppTitleBar.IsBackButtonVisible = route == NavigationRoutes.Settings;
        AppTitleBar.BackRequested += (_, _) => _navigation.NavigateTo(NavigationRoutes.Platform);

        _shell.NavigateToInitial();
    }
}
