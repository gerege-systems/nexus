namespace NexusDesktop.Domain.Auth;

/// State enum matching the backend web flow
/// (backend/internal/auth/web_login_service.go).
public enum WebAuthState
{
    Pushed,
    Confirmed,
    Expired,
    Failed,
}

public sealed record WebAuthSession(
    Guid SessionId,
    string ControlCode,
    string PollToken,
    DateTimeOffset ExpiresAt,
    string? DeviceLinkUrl = null,
    // DeviceLinkUrl is the first frame of a v3 QR code, which the screen
    // redraws every second (ICitizenAuthService.RefreshQrAsync).
    bool QrRefresh = false,
    // The mock e-ID rail (never production): the sign-in widget offers «Dev нэвтрэх».
    bool Mock = false);

public sealed record WebAuthSessionStatus(
    WebAuthState State,
    string? SessionToken,
    Guid? UserId,
    string? FailureReason,
    DateTimeOffset? ExpiresAt,
    // The poll's `Set-Cookie: session_token=…` header, as the server sent it —
    // the work area's only sign-in (docs/SHELL_CONTRACT.md, «Native нэвтрэлт
    // ажлын мужид хэрхэн хүрэх вэ»). Only on Confirmed.
    string? WorkAreaCookie = null)
{
    public bool IsTerminal => State != WebAuthState.Pushed;
}

public sealed record WebSession(
    string Token,
    Guid UserId,
    DateTimeOffset ExpiresAt,
    string NationalId,
    string FullName,
    string KycLevel,
    // Login session-ий pollToken. Session-bound `/api/*` (dashboard, certificates,
    // representations, children)-д {sessionId=Token, pollToken} хосоор дамжуулна —
    // backend identity-г эндээс гаргана (клиентийн personId-д итгэхгүй).
    string PollToken = "",
    // WebAuthSessionStatus.WorkAreaCookie; PlatformPage hands it to the webview.
    string WorkAreaCookie = "")
{
    public bool IsValid(DateTimeOffset utcNow) => utcNow < ExpiresAt;
}

public sealed record UserProfile(
    Guid UserId,
    string NationalId,
    string FullName,
    string FullNameLatin,
    string KycLevel,
    string Status,
    DateTimeOffset CreatedAt);
