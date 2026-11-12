using System.Collections.ObjectModel;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Domain.Auth;
using NexusDesktop.Domain.Primitives;
using NexusDesktop.Presentation.Navigation;
using NexusDesktop.Presentation.Services;

namespace NexusDesktop.Presentation.ViewModels.Pages;

/// Mirrors the web /login state machine exactly:
///   idle -> loading -> waiting -> success / error
/// Backend `state` field maps to UI as in web/src/components/LoginCard.tsx.
public enum LoginPhase
{
    Idle,
    Loading,
    Waiting,
    Success,
    Error,
}

/// Matches the web tab switcher — "Регистрийн дугаар" vs "QR код". Token
/// sign-in is not offered on Windows.
public enum LoginMode
{
    NationalId,
    Qr,
}

public partial class LoginViewModel : ObservableObject, IDisposable
{
    public void Dispose()
    {
        _flowCts?.Cancel();
        _flowCts?.Dispose();
        _flowCts = null;
        GC.SuppressFinalize(this);
    }

    private readonly ILocalizationService _l10n;
    private readonly ICitizenAuthService _auth;
    private readonly IUserProfileService _profile;
    private readonly IWebSessionStore _sessions;
    private readonly INavigationService _navigation;
    private readonly IUiDispatcher _ui;
    private readonly IClock _clock;

    private CancellationTokenSource? _flowCts;
    private DateTimeOffset _expiresAt;
    private TimeSpan _validFor = TimeSpan.FromMinutes(3);
    private Guid _sessionId;

    public LoginViewModel(
        ILocalizationService l10n,
        ICitizenAuthService auth,
        IUserProfileService profile,
        IWebSessionStore sessions,
        INavigationService navigation,
        IUiDispatcher ui,
        IClock clock)
    {
        _l10n = l10n;
        _auth = auth;
        _profile = profile;
        _sessions = sessions;
        _navigation = navigation;
        _ui = ui;
        _clock = clock;
        RefreshLabels();
    }

    [ObservableProperty] private string _nationalIdPlaceholder = string.Empty;

    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(InitiateCommand))]
    private string _nationalId = string.Empty;

    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(InitiateCommand))]
    private LoginMode _mode = LoginMode.NationalId;

    [RelayCommand]
    private void SelectMode(string modeName)
    {
        var newMode = modeName?.ToLowerInvariant() switch
        {
            "qr"    => LoginMode.Qr,
            _       => LoginMode.NationalId,
        };
        if (newMode == Mode)
        {
            return;
        }
        Mode = newMode;
        // Web auto-initiates the QR session as soon as QR is chosen; mirror that
        // so the citizen sees the QR + code at once. TryAgain starts it itself
        // (QR mode) — starting here too would begin a second session.
        if (Phase != LoginPhase.Idle)
        {
            TryAgain();
        }
        else if (newMode == LoginMode.Qr && InitiateCommand.CanExecute(null))
        {
            InitiateCommand.Execute(null);
        }
    }

    /// Called from the page's OnNavigatedTo. WinUI 3 caches Page
    /// instances by default, so this same LoginPage (and its singleton
    /// LoginViewModel) is reused on every navigation — including after
    /// logout. Without an explicit reset, error messages and old QR
    /// payloads from a previous attempt would still be on screen when
    /// the citizen returns. We snap state back to Idle, drop the cached
    /// QR + control code, then auto-initiate the right path for the
    /// current Mode.
    public void OnEnteredPage()
    {
        _flowCts?.Cancel();
        _flowCts = null;
        _ui.Post(() =>
        {
            IsWidgetOpen = false;
            ResetVisualState();
            ErrorMessage = string.Empty;
            // Don't clobber a flow that's already in progress (could
            // happen if OnNavigatedTo fires twice in close succession).
            if (Phase is LoginPhase.Error or LoginPhase.Success)
            {
                Phase = LoginPhase.Idle;
            }
            if (Mode == LoginMode.Qr && Phase == LoginPhase.Idle && InitiateCommand.CanExecute(null))
            {
                InitiateCommand.Execute(null);
            }
        });
    }

    // ----- The e-ID sign-in widget (the web's eid-login.js, as on macOS, iOS
    // and Android): a button opens it; QR first, a registration number instead.
    // Its views follow Phase and Mode through these flags.

    [ObservableProperty] private bool _isWidgetOpen;

    /// «Байгууллага»: pressed, the work area opens «register an organisation»
    /// after the sign-in — the web's own dialog (/work?found=1), the one the
    /// web widget's chip leads to. Kept static: this view model is transient,
    /// and the work area that reads it is another page.
    [ObservableProperty, NotifyPropertyChangedFor(nameof(PersonalChecked), nameof(OrganisationChecked))]
    private bool _foundOrganisation;

    // The switch's two halves as RadioButton.IsChecked wants them (bool?: x:Bind
    // will not bind a two-way bool to it): «Хувь хүн», the default, and «Байгууллага».
    public bool? PersonalChecked
    {
        get => !FoundOrganisation;
        set => FoundOrganisation = value != true;
    }

    public bool? OrganisationChecked
    {
        get => FoundOrganisation;
        set => FoundOrganisation = value == true;
    }

    private static bool s_foundOrganisation;

    partial void OnFoundOrganisationChanged(bool value) => s_foundOrganisation = value;

    /// Where the work area starts: /work, or /work?found=1 once, after «Байгууллага».
    public static string TakeWorkPath()
    {
        var path = s_foundOrganisation ? "/work?found=1" : "/work";
        s_foundOrganisation = false;
        return path;
    }

    /// A QR that ran out: covered, with a new one a click away (web: expireQR).
    [ObservableProperty] private bool _isQrExpired;

    /// The start said `mock`: «Dev нэвтрэх» approves it (never in production).
    [ObservableProperty] private bool _isMock;

    [ObservableProperty] private bool _devSent;

    /// The timer bar's fill, 0–1.
    [ObservableProperty] private double _remainingFraction = 1;

    public bool ShowStarting => Phase == LoginPhase.Loading;
    public bool ShowQrWait => Phase == LoginPhase.Waiting && Mode == LoginMode.Qr;
    public bool ShowSent => Phase == LoginPhase.Waiting && Mode == LoginMode.NationalId;
    public bool ShowRegForm => Mode == LoginMode.NationalId && Phase is LoginPhase.Idle;
    public bool ShowFailed => Phase == LoginPhase.Error;
    public bool ShowOtherWays => Phase != LoginPhase.Success;
    public bool ShowUseQr => Mode != LoginMode.Qr;
    public bool ShowUseReg => Mode != LoginMode.NationalId;
    public bool ShowDev => IsMock && Phase == LoginPhase.Waiting && !IsQrExpired;
    public bool ShowTimerValid => !IsQrExpired;

    partial void OnPhaseChanged(LoginPhase value) => NotifyWidget();
    partial void OnModeChanged(LoginMode value) => NotifyWidget();
    partial void OnIsQrExpiredChanged(bool value) => NotifyWidget();
    partial void OnIsMockChanged(bool value) => NotifyWidget();

    private static readonly string[] WidgetFlags =
    [
        nameof(ShowStarting), nameof(ShowQrWait), nameof(ShowSent), nameof(ShowRegForm),
        nameof(ShowFailed), nameof(ShowOtherWays),
        nameof(ShowUseQr), nameof(ShowUseReg), nameof(ShowDev), nameof(ShowTimerValid),
    ];

    private void NotifyWidget()
    {
        foreach (var name in WidgetFlags)
        {
            OnPropertyChanged(name);
        }
    }

    /// The button: open the widget and start a QR sign-in at once.
    [RelayCommand]
    private void OpenWidget()
    {
        IsWidgetOpen = true;
        FoundOrganisation = false;
        Mode = LoginMode.Qr;
        TryAgain();
    }

    [RelayCommand]
    private void CloseWidget()
    {
        IsWidgetOpen = false;
        Cancel();
    }

    /// The mock rail's approval, as a phone would give it; the running poll
    /// then finishes the sign-in.
    [RelayCommand]
    private async Task DevApproveAsync()
    {
        DevSent = true;
        var result = await _auth.MockApproveAsync(_sessionId, CancellationToken.None).ConfigureAwait(false);
        if (result.IsFailure)
        {
            _ui.Post(() => DevSent = false);
        }
    }

    [ObservableProperty]
    private byte[]? _qrPng;

    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(InitiateCommand))]
    [NotifyPropertyChangedFor(nameof(IsLoading))]
    [NotifyPropertyChangedFor(nameof(IsSuccess))]
    [NotifyPropertyChangedFor(nameof(IsError))]
    private LoginPhase _phase = LoginPhase.Idle;

    public bool IsLoading => Phase == LoginPhase.Loading;
    public bool IsSuccess => Phase == LoginPhase.Success;
    public bool IsError => Phase == LoginPhase.Error;

    /// The verification code, one entry per digit, however many the backend
    /// sends (e-ID Mongolia: five). The screen draws a box for each.
    public ObservableCollection<string> CodeDigits { get; } = new();

    [ObservableProperty] private string _countdown = "03:00";

    [ObservableProperty] private bool _isCountdownCritical;

    [ObservableProperty] private string _errorMessage = string.Empty;

    [RelayCommand(CanExecute = nameof(CanInitiate))]
    private async Task InitiateAsync()
    {
        ResetVisualState();
        Phase = LoginPhase.Loading;
        ErrorMessage = string.Empty;

        Domain.Primitives.Result<WebAuthSession> initResult;

        if (Mode == LoginMode.Qr)
        {
            initResult = await _auth.InitiateQrAsync(CancellationToken.None).ConfigureAwait(false);
        }
        else
        {
            var trimmed = (NationalId ?? string.Empty).Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(trimmed) || trimmed.Length < 10)
            {
                ErrorMessage = _l10n.GetString("Login_Error_NationalIdRequired");
                Phase = LoginPhase.Error;
                return;
            }
            NationalId = trimmed;
            initResult = await _auth.InitiateAsync(trimmed, CancellationToken.None).ConfigureAwait(false);
        }

        if (initResult.IsFailure)
        {
            _ui.Post(() =>
            {
                ErrorMessage = TranslateError(initResult.Error);
                Phase = LoginPhase.Error;
            });
            return;
        }

        var session = initResult.Value;
        byte[]? qrPngBytes = null;
        if (!string.IsNullOrWhiteSpace(session.DeviceLinkUrl))
        {
            try
            {
                qrPngBytes = GenerateQrPng(session.DeviceLinkUrl!);
            }
            catch (Exception ex)
            {
                System.Diagnostics.Debug.WriteLine($"QR generation failed: {ex}");
            }
        }

        _ui.Post(() =>
        {
            ApplyControlCode(session.ControlCode);
            QrPng = qrPngBytes;
            _expiresAt = session.ExpiresAt;
            _sessionId = session.SessionId;
            var validFor = _expiresAt - _clock.UtcNow;
            _validFor = validFor > TimeSpan.Zero ? validFor : TimeSpan.FromMinutes(3);
            IsMock = session.Mock;
            UpdateCountdownDisplay();
            Phase = LoginPhase.Waiting;
        });

        _flowCts?.Cancel();
        _flowCts = new CancellationTokenSource();
        var token = _flowCts.Token;
        _ = Task.Run(() => CountdownLoopAsync(token), token);
        _ = Task.Run(() => PollLoopAsync(session.SessionId, session.PollToken, token), token);
        if (session.QrRefresh)
        {
            _ = Task.Run(() => QrRefreshLoopAsync(session.SessionId, session.PollToken, token), token);
        }
    }

    /// Redraws the v3 QR code once a second, as the web's EIDLogin does: its
    /// authCode goes stale within the CA's window. It ends with the wait: once
    /// the sign-in finishes the flow is spent and every redraw is refused. A
    /// timed-out or dropped redraw keeps the code on screen; any other refusal,
    /// or a session with nothing to redraw, ends the loop.
    private async Task QrRefreshLoopAsync(Guid sessionId, string pollToken, CancellationToken ct)
    {
        try
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
            while (await timer.WaitForNextTickAsync(ct).ConfigureAwait(false))
            {
                if (Phase != LoginPhase.Waiting) return;
                var result = await _auth.RefreshQrAsync(sessionId, pollToken, ct).ConfigureAwait(false);
                if (ct.IsCancellationRequested) return;
                if (result.IsFailure)
                {
                    if (result.Error.Code is ApiErrorCode.Timeout or ApiErrorCode.Network) continue;
                    return;
                }
                if (result.Value is not { } link) return;

                byte[] png;
                try
                {
                    png = GenerateQrPng(link);
                }
                catch (Exception ex)
                {
                    System.Diagnostics.Debug.WriteLine($"QR generation failed: {ex}");
                    continue;
                }
                _ui.Post(() =>
                {
                    if (ct.IsCancellationRequested || Phase != LoginPhase.Waiting) return;
                    QrPng = png;
                });
            }
        }
        catch (OperationCanceledException) { }
    }

    private bool CanInitiate()
    {
        if (Phase is LoginPhase.Loading or LoginPhase.Waiting)
        {
            return false;
        }
        if (Mode == LoginMode.Qr)
        {
            return true;
        }
        return !string.IsNullOrWhiteSpace(NationalId) && NationalId.Trim().Length >= 10;
    }

    private static byte[] GenerateQrPng(string payload)
    {
        using var gen = new QRCoder.QRCodeGenerator();
        using var data = gen.CreateQrCode(payload, QRCoder.QRCodeGenerator.ECCLevel.M);
        var png = new QRCoder.PngByteQRCode(data);
        return png.GetGraphic(pixelsPerModule: 10);
    }

    private void Cancel()
    {
        _flowCts?.Cancel();
        _flowCts = null;
        _ui.Post(() =>
        {
            ResetVisualState();
            Phase = LoginPhase.Idle;
        });
    }

    [RelayCommand]
    private void TryAgain()
    {
        _flowCts?.Cancel();
        _flowCts = null;
        _ui.Post(() =>
        {
            ResetVisualState();
            ErrorMessage = string.Empty;
            Phase = LoginPhase.Idle;
            // QR mode self-restarts; ID mode waits for the user to retype.
            if (Mode == LoginMode.Qr && InitiateCommand.CanExecute(null))
            {
                InitiateCommand.Execute(null);
            }
        });
    }


    private async Task PollLoopAsync(Guid sessionId, string pollToken, CancellationToken ct)
    {
        try
        {
            // The backend holds each poll up to LongPollTimeoutMs and answers
            // RUNNING when the window fills; the pause only spaces out retries.
            using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(1500));
            while (!ct.IsCancellationRequested)
            {
                var result = await _auth.PollAsync(sessionId, pollToken, ct).ConfigureAwait(false);
                if (ct.IsCancellationRequested) return;

                // A timed-out or dropped poll is not an answer: ask again until
                // the countdown ends the session.
                if (result.IsFailure && result.Error.Code is ApiErrorCode.Timeout or ApiErrorCode.Network)
                {
                    try { if (!await timer.WaitForNextTickAsync(ct).ConfigureAwait(false)) return; }
                    catch (OperationCanceledException) { return; }
                    continue;
                }

                if (result.IsFailure)
                {
                    _ui.Post(() =>
                    {
                        ErrorMessage = TranslateError(result.Error);
                        Phase = LoginPhase.Error;
                    });
                    return;
                }

                var status = result.Value;
                if (status.IsTerminal)
                {
                    await ApplyTerminalAsync(status, pollToken, ct).ConfigureAwait(false);
                    return;
                }

                try { if (!await timer.WaitForNextTickAsync(ct).ConfigureAwait(false)) return; }
                catch (OperationCanceledException) { return; }
            }
        }
        catch (OperationCanceledException) { }
    }

    private async Task CountdownLoopAsync(CancellationToken ct)
    {
        try
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
            while (await timer.WaitForNextTickAsync(ct).ConfigureAwait(false))
            {
                var remaining = _expiresAt - _clock.UtcNow;
                if (remaining <= TimeSpan.Zero)
                {
                    _ui.Post(Expire);
                    _flowCts?.Cancel();
                    return;
                }
                _ui.Post(UpdateCountdownDisplay);
            }
        }
        catch (OperationCanceledException) { }
    }

    private async Task ApplyTerminalAsync(WebAuthSessionStatus status, string pollToken, CancellationToken ct)
    {
        switch (status.State)
        {
            case WebAuthState.Confirmed when !string.IsNullOrWhiteSpace(status.SessionToken) && status.UserId is { } uid:
                // Session-bound `/api/*` (dashboard, certificates, representations,
                // children) шаарддаг pollToken-ыг хадгална — login-ий (sessionId, pollToken)
                // хосыг дараагийн дата дуудлагад дахин ашиглана.
                var bootstrap = new WebSession(
                    status.SessionToken!,
                    uid,
                    status.ExpiresAt ?? _clock.UtcNow.AddHours(8),
                    NationalId: string.Empty,
                    FullName: string.Empty,
                    KycLevel: string.Empty,
                    PollToken: pollToken,
                    WorkAreaCookie: status.WorkAreaCookie ?? string.Empty);
                await _sessions.SaveAsync(bootstrap, ct).ConfigureAwait(false);

                var profileResult = await _profile.GetMeAsync(ct).ConfigureAwait(false);
                if (profileResult.IsFailure)
                {
                    await _sessions.ClearAsync(ct).ConfigureAwait(false);
                    _ui.Post(() =>
                    {
                        ErrorMessage = TranslateError(profileResult.Error);
                        Phase = LoginPhase.Error;
                    });
                    return;
                }
                var p = profileResult.Value;
                var session = bootstrap with
                {
                    NationalId = p.NationalId,
                    FullName = p.FullName,
                    KycLevel = p.KycLevel,
                };
                await _sessions.SaveAsync(session, ct).ConfigureAwait(false);
                _ui.Post(() => Phase = LoginPhase.Success);
                // Brief "redirecting..." pause to mirror web, then navigate.
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await Task.Delay(1200, ct).ConfigureAwait(false);
                        _ui.Post(() => _navigation.NavigateTo(NavigationRoutes.Platform));
                    }
                    catch (OperationCanceledException) { }
                }, ct);
                break;

            case WebAuthState.Expired:
                _ui.Post(Expire);
                break;

            case WebAuthState.Failed:
                _ui.Post(() =>
                {
                    ErrorMessage = MapFailureReason(status.FailureReason);
                    Phase = LoginPhase.Error;
                });
                break;

            default:
                _ui.Post(() =>
                {
                    ErrorMessage = _l10n.GetString("Login_Error_VerifyFailed");
                    Phase = LoginPhase.Error;
                });
                break;
        }
    }

    /// A QR that ran out is covered, with a new one a click away; a push that
    /// ran out is an error with «Дахин оролдох».
    private void Expire()
    {
        if (Mode == LoginMode.Qr)
        {
            IsQrExpired = true;
            return;
        }
        ErrorMessage = _l10n.GetString("Login_Error_Timeout");
        Phase = LoginPhase.Error;
    }

    private string MapFailureReason(string? reason)
    {
        if (string.IsNullOrWhiteSpace(reason))
        {
            return _l10n.GetString("Login_Error_VerifyFailed");
        }
        if (reason.Contains("decline", StringComparison.OrdinalIgnoreCase)
            || reason.Contains("reject", StringComparison.OrdinalIgnoreCase)
            || reason.Contains("user_refused", StringComparison.OrdinalIgnoreCase))
        {
            return _l10n.GetString("Login_Error_Declined");
        }
        return _l10n.GetString("Login_Error_VerifyFailed");
    }

    private string TranslateError(ApiError error)
    {
        if (error.Message == "endpoint_not_deployed")
        {
            return _l10n.GetString("Login_Error_EndpointMissing");
        }
        return error.Code switch
        {
            ApiErrorCode.NotFound => _l10n.GetString("Login_Error_UserNotFound"),
            ApiErrorCode.Network or ApiErrorCode.Timeout => _l10n.GetString("Login_Error_Backend"),
            ApiErrorCode.Unauthorized => _l10n.GetString("Login_Error_Backend"),
            _ => string.IsNullOrWhiteSpace(error.Message)
                    ? _l10n.GetString("Login_Error_Generic")
                    : error.Message,
        };
    }

    private void UpdateCountdownDisplay()
    {
        var remaining = _expiresAt - _clock.UtcNow;
        if (remaining < TimeSpan.Zero) remaining = TimeSpan.Zero;
        // «2:58», as the widget shows it; amber for the last half minute.
        Countdown = string.Create(CultureInfo.InvariantCulture, $"{(int)remaining.TotalMinutes}:{remaining.Seconds:00}");
        IsCountdownCritical = remaining.TotalSeconds <= 30;
        RemainingFraction = Math.Clamp(remaining / _validFor, 0, 1);
    }

    private void ApplyControlCode(string code)
    {
        CodeDigits.Clear();
        foreach (var digit in (code ?? string.Empty).Trim())
        {
            CodeDigits.Add(digit.ToString(CultureInfo.InvariantCulture));
        }
    }

    private void ResetVisualState()
    {
        CodeDigits.Clear();
        Countdown = "3:00";
        IsCountdownCritical = false;
        IsQrExpired = false;
        IsMock = false;
        DevSent = false;
        RemainingFraction = 1;
        _expiresAt = default;
        QrPng = null;
    }

    private void RefreshLabels()
    {
        NationalIdPlaceholder = _l10n.GetString("Login_NationalId_Placeholder");
    }
}
