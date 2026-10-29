using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using NexusGeregeDesktop.Application.Abstractions;
using NexusGeregeDesktop.Presentation.Navigation;
using NexusGeregeDesktop.Presentation.Services;

namespace NexusGeregeDesktop.Presentation.ViewModels.Pages;

/// Нэвтэрсний дараах эхний дэлгэц — macOS `DashboardPage`-ийн дүйцэл.
///
/// Агуулга нь зөвхөн хадгалсан session (нэр, РД, KYC): сүлжээ шаардахгүй.
/// Өмнө нь `/api/dashboard`, `/api/devices`, `/api/activity`-г дууддаг байсан;
/// тэдгээр нь 089375cf-д хасагдаж 404 өгдөг. Платформын өгөгдөл ажлын мужид.
public partial class DashboardViewModel : ObservableObject
{
    private readonly ILocalizationService _l10n;
    private readonly IWebSessionStore _sessions;
    private readonly INavigationService _navigation;

    public DashboardViewModel(
        ILocalizationService l10n,
        IWebSessionStore sessions,
        INavigationService navigation)
    {
        _l10n = l10n;
        _sessions = sessions;
        _navigation = navigation;
        RefreshLabels();
        _l10n.CultureChanged += (_, _) => RefreshLabels();
    }

    [ObservableProperty] private string _greeting = string.Empty;
    [ObservableProperty] private string _nationalIdLabel = string.Empty;
    [ObservableProperty] private string _kycLabel = string.Empty;
    [ObservableProperty] private string _platformLabel = string.Empty;

    [ObservableProperty] private string _displayName = string.Empty;
    [ObservableProperty] private string _displayNationalId = string.Empty;
    [ObservableProperty] private string _displayKyc = string.Empty;

    [RelayCommand]
    private async Task LoadAsync()
    {
        await _sessions.LoadAsync().ConfigureAwait(true);
        if (_sessions.Current is not { } s)
        {
            _navigation.NavigateTo(NavigationRoutes.Login);
            return;
        }
        DisplayName = s.FullName;
        DisplayNationalId = string.IsNullOrWhiteSpace(s.NationalId) ? "—" : s.NationalId;
        DisplayKyc = string.IsNullOrWhiteSpace(s.KycLevel) ? "—" : s.KycLevel;
    }

    [RelayCommand]
    private void OpenPlatform() => _navigation.NavigateTo(NavigationRoutes.Platform);

    private void RefreshLabels()
    {
        Greeting = _l10n.GetString("Dashboard_Greeting");
        NationalIdLabel = _l10n.GetString("Login_Result_NationalId");
        KycLabel = _l10n.GetString("Login_Result_KycLevel");
        PlatformLabel = _l10n.GetString("Nav_Platform");
    }
}
