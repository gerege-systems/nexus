using NexusDesktop.Application.Abstractions;
using NexusDesktop.Application.Configuration;
using NexusDesktop.Client.Navigation;
using NexusDesktop.Presentation.Navigation;
using NexusDesktop.Presentation.Services;
using NexusDesktop.Presentation.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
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

    /// Settings, as the phone's Settings tab has them: who is signed in and
    /// sign-out, the language (Windows decides it), version, server, help links.
    private async void OnSettingsClick(object sender, RoutedEventArgs e)
    {
        var l10n = App.Services.GetRequiredService<ILocalizationService>();
        var session = App.Services.GetRequiredService<IWebSessionStore>().Current;
        var baseUrl = App.Services.GetRequiredService<IOptions<NexusDesktopOptions>>().Value.Backend.BaseUrl;

        var panel = new StackPanel { Spacing = 14, MinWidth = 380 };
        if (session is not null)
        {
            panel.Children.Add(new TextBlock
            {
                Text = string.IsNullOrWhiteSpace(session.FullName) ? l10n.GetString("Settings_SignedIn") : session.FullName,
                FontSize = 16,
                FontWeight = Microsoft.UI.Text.FontWeights.SemiBold,
            });
        }
        panel.Children.Add(Row(l10n.GetString("Settings_Language"), l10n.GetString("Settings_LanguageSystem")));
        panel.Children.Add(Link(l10n.GetString("Settings_LanguageOpen"), "ms-settings:regionlanguage"));
        panel.Children.Add(Row(l10n.GetString("Settings_Version"), typeof(App).Assembly.GetName().Version?.ToString(3) ?? "1.0.0"));
        panel.Children.Add(Row(l10n.GetString("Settings_Server"), Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ? uri.Host : baseUrl));
        panel.Children.Add(Link(l10n.GetString("Settings_Help"), Docs));
        panel.Children.Add(Link(l10n.GetString("Settings_Terms"), Docs));
        panel.Children.Add(Link(l10n.GetString("Settings_Privacy"), Docs));

        var dialog = new ContentDialog
        {
            XamlRoot = Content.XamlRoot,
            Title = l10n.GetString("Settings_Title"),
            Content = panel,
            CloseButtonText = l10n.GetString("Settings_Close"),
            PrimaryButtonText = session is null ? string.Empty : l10n.GetString("Settings_SignOut"),
        };
        if (await dialog.ShowAsync() == ContentDialogResult.Primary)
        {
            _shell.RequestLogout();
        }
    }

    private const string Docs = "https://docs.nexus.gerege.net";

    private static Grid Row(string label, string value)
    {
        var row = new Grid();
        row.Children.Add(new TextBlock { Text = label });
        row.Children.Add(new TextBlock { Text = value, Opacity = 0.7, HorizontalAlignment = HorizontalAlignment.Right });
        return row;
    }

    private static HyperlinkButton Link(string text, string url) =>
        new() { Content = text, NavigateUri = new Uri(url), Padding = new Thickness(0) };
}
