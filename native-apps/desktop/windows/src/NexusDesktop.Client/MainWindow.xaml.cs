using NexusDesktop.Client.Navigation;
using NexusDesktop.Presentation.Navigation;
using NexusDesktop.Presentation.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace NexusDesktop.Client;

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

        _shell = App.Services.GetRequiredService<ShellViewModel>();
        _navigation = (NavigationService)App.Services.GetRequiredService<INavigationService>();
        _navigation.AttachFrame(ContentFrame);

        _shell.NavigateToInitial();
    }
}
