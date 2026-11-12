using NexusDesktop.Domain.Auth;
using NexusDesktop.Domain.Primitives;

namespace NexusDesktop.Application.Abstractions;

public interface ICitizenAuthService
{
    Task<Result<WebAuthSession>> InitiateAsync(string nationalId, CancellationToken ct = default);

    /// QR-based citizen auth. Backend returns control_code + device_link_url
    /// that the citizen scans with the e-ID mobile app. No national_id needed.
    Task<Result<WebAuthSession>> InitiateQrAsync(CancellationToken ct = default);

    /// Approves a started sign-in on the mock e-ID rail (Debug dev sign-in).
    /// 404 off the mock rail and in production.
    Task<Result> MockApproveAsync(Guid sessionId, CancellationToken ct = default);

    Task<Result<WebAuthSessionStatus>> PollAsync(Guid sessionId, string pollToken, CancellationToken ct = default);

    /// The v3 QR code for this second. Null when the session has no code to
    /// redraw (legacy link, push, decoy) — the screen keeps the one it has.
    Task<Result<string?>> RefreshQrAsync(Guid sessionId, string pollToken, CancellationToken ct = default);

    Task<Result> LogoutAsync(CancellationToken ct = default);
}

public interface IUserProfileService
{
    Task<Result<UserProfile>> GetMeAsync(CancellationToken ct = default);
}
