using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Domain.Auth;
using NexusDesktop.Domain.Primitives;
using Microsoft.Extensions.Logging;
using Polly.Timeout;

namespace NexusDesktop.Infrastructure.Auth;

/// Citizen-facing auth flow — **first-party** model (see BACKEND-INTEGRATION.md).
///
/// Talks to THIS PLATFORM's own public auth routes, exactly like the browser
/// does (no RP secret, no device HMAC, no bearer):
///   • national-id push  → POST /api/v1/auth/eid/start-id {national_id, callbackUrl}
///   • QR                → POST /api/v1/auth/eid/start     {callbackUrl}
///   • poll              → POST /api/v1/auth/eid/poll      {session_id, flow_token}
///   • v3 QR redraw      → POST /api/v1/auth/eid/qr        {session_id, flow_token}
///
/// The QR code draws `device_link_url`, as the web's EIDLogin does. Under v3
/// device links (the only ones e-ID Mongolia opens since 2026-10-02) it carries
/// an authCode that goes stale within seconds, so the start answers
/// `qr_refresh: true` and the screen redraws it once a second.
///
/// It used to call `/api/start`, `/api/login-notify` and `/api/status`, which
/// nginx proxies to eidmongolia.mn — e-ID Mongolia's OWN web app. Sessions were
/// therefore opened under THEIR demo relying party, and the citizen read
/// "RP Demo Bank" on the phone while approving a sign-in to this product.
///
/// The poll returns the citizen block inline on completion (no bearer, no
/// `/me`), so on success we stash that identity in
/// <see cref="ISessionIdentityCache"/> for `UserProfileService.GetMeAsync`.
/// `callbackUrl` is empty on purpose: the platform only accepts its own
/// `${PUBLIC_ORIGIN}/auth/eid/callback`, and a desktop has nowhere to return to.
public sealed class CitizenAuthService : ICitizenAuthService
{
    /// The web session default TTL isn't echoed by `/api/*`; use a conservative
    /// client-side estimate purely to drive the "code expired" UI countdown.
    private static readonly TimeSpan SessionTtl = TimeSpan.FromMinutes(5);

    /// `backend/internal/platform/security/csrf.go` → `TenantSessionCookie`.
    public const string WorkAreaCookieName = "session_token";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly HttpClient _http;
    private readonly IWebSessionStore _sessions;
    private readonly ISessionIdentityCache _identity;
    private readonly ILogger<CitizenAuthService> _logger;

    public CitizenAuthService(
        HttpClient http,
        IWebSessionStore sessions,
        ISessionIdentityCache identity,
        ILogger<CitizenAuthService> logger)
    {
        _http = http;
        _sessions = sessions;
        _identity = identity;
        _logger = logger;
    }

    public async Task<Result<WebAuthSession>> InitiateAsync(string nationalId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(nationalId))
        {
            return Result<WebAuthSession>.Failure(ApiError.BadRequest("national_id is required."));
        }

        // POST /api/v1/auth/eid/start-id. `national_id` may be РД / civil-id /
        // PNOMN-… — the server resolves any of them. Rate-limited per target.
        var body = new StartByIdBody(nationalId.Trim(), string.Empty);
        try
        {
            using var resp = await _http
                .PostAsJsonAsync("/api/v1/auth/eid/start-id", body, JsonOptions, ct)
                .ConfigureAwait(false);

            if (!resp.IsSuccessStatusCode)
            {
                return Result<WebAuthSession>.Failure(await MapErrorAsync(resp, ct).ConfigureAwait(false));
            }

            var dto = await resp.Content
                .ReadFromJsonAsync<PlatformStartResponse>(JsonOptions, ct)
                .ConfigureAwait(false);

            return BuildSession(dto, deviceLinkFromQr: false);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Result<WebAuthSession>.Failure(ApiError.Cancelled("Initiate cancelled."));
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Web auth initiate network error");
            return Result<WebAuthSession>.Failure(ApiError.Network("Initiate network error.", ex.Message));
        }
    }

    public async Task<Result<WebAuthSession>> InitiateQrAsync(CancellationToken ct = default)
    {
        try
        {
            // POST /api/v1/auth/eid/start → {session_id, device_link_url,
            // verification_code, flow_token, qr_refresh}.
            using var resp = await _http
                .PostAsJsonAsync("/api/v1/auth/eid/start", new StartBody(string.Empty), JsonOptions, ct)
                .ConfigureAwait(false);

            if (!resp.IsSuccessStatusCode)
            {
                return Result<WebAuthSession>.Failure(await MapErrorAsync(resp, ct).ConfigureAwait(false));
            }

            var dto = await resp.Content
                .ReadFromJsonAsync<PlatformStartResponse>(JsonOptions, ct)
                .ConfigureAwait(false);

            return BuildSession(dto, deviceLinkFromQr: true);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Result<WebAuthSession>.Failure(ApiError.Cancelled("QR init cancelled."));
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Web auth QR init network error");
            return Result<WebAuthSession>.Failure(ApiError.Network("QR init network error.", ex.Message));
        }
    }

    public async Task<Result<WebAuthSessionStatus>> PollAsync(Guid sessionId, string pollToken, CancellationToken ct = default)
    {
        if (sessionId == Guid.Empty)
        {
            return Result<WebAuthSessionStatus>.Failure(ApiError.BadRequest("sessionId required."));
        }
        // The platform's poll needs the flow token the start returned: the
        // session id is shown in the QR code, so it is not a secret and on its
        // own finishes nothing (backend platform/eid/flow). This client keeps no
        // cookies, so the token travels in the body. BuildSession carries it in
        // WebAuthSession.PollToken.

        // POST /api/v1/auth/eid/poll {session_id}. The server holds the request
        // for up to 25s (`eid.PollWindow`) and answers RUNNING when that window
        // fills; the ViewModel re-polls.
        try
        {
            using var resp = await _http
                .PostAsJsonAsync("/api/v1/auth/eid/poll", new PollBody(sessionId.ToString("D"), pollToken ?? string.Empty), JsonOptions, ct)
                .ConfigureAwait(false);

            if (!resp.IsSuccessStatusCode)
            {
                return Result<WebAuthSessionStatus>.Failure(await MapErrorAsync(resp, ct).ConfigureAwait(false));
            }

            var dto = await resp.Content
                .ReadFromJsonAsync<PollResponse>(JsonOptions, ct)
                .ConfigureAwait(false);

            if (dto is null)
            {
                return Result<WebAuthSessionStatus>.Failure(ApiError.Internal("Backend returned empty body."));
            }

            var status = MapStatus(sessionId, dto);
            if (status.State == WebAuthState.Confirmed
                && resp.Headers.TryGetValues("Set-Cookie", out var setCookies))
            {
                // The handler keeps no cookies (UseCookies = false), so the
                // header is still here. Only this one cookie is carried over.
                status = status with
                {
                    WorkAreaCookie = setCookies.FirstOrDefault(c => c.StartsWith(WorkAreaCookieName + "=", StringComparison.Ordinal)),
                };
            }
            return Result<WebAuthSessionStatus>.Success(status);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Result<WebAuthSessionStatus>.Failure(ApiError.Cancelled("Poll cancelled."));
        }
        catch (Exception ex) when (ex is OperationCanceledException or TimeoutRejectedException)
        {
            // The client or resilience timeout, not the caller: the ViewModel
            // polls again.
            _logger.LogWarning(ex, "Web auth poll timed out");
            return Result<WebAuthSessionStatus>.Failure(ApiError.Timeout("Poll timed out.", ex.Message));
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Web auth poll network error");
            return Result<WebAuthSessionStatus>.Failure(ApiError.Network("Poll network error.", ex.Message));
        }
    }

    public async Task<Result> MockApproveAsync(Guid sessionId, CancellationToken ct = default)
    {
        // POST /api/v1/auth/eid/mock-approve {session_id} — the mock e-ID rail
        // only; 404 off it and in production.
        try
        {
            using var resp = await _http
                .PostAsJsonAsync("/api/v1/auth/eid/mock-approve", new MockApproveBody(sessionId.ToString("D")), JsonOptions, ct)
                .ConfigureAwait(false);
            return resp.IsSuccessStatusCode
                ? Result.Success()
                : Result.Failure(await MapErrorAsync(resp, ct).ConfigureAwait(false));
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Result.Failure(ApiError.Cancelled("Mock approve cancelled."));
        }
        catch (HttpRequestException ex)
        {
            return Result.Failure(ApiError.Network("Mock approve network error.", ex.Message));
        }
    }

    public async Task<Result<string?>> RefreshQrAsync(Guid sessionId, string pollToken, CancellationToken ct = default)
    {
        try
        {
            using var resp = await _http
                .PostAsJsonAsync("/api/v1/auth/eid/qr", new PollBody(sessionId.ToString("D"), pollToken ?? string.Empty), JsonOptions, ct)
                .ConfigureAwait(false);

            // 404: this session has no v3 code to redraw.
            if (resp.StatusCode == HttpStatusCode.NotFound)
            {
                return Result<string?>.Success(null);
            }
            if (!resp.IsSuccessStatusCode)
            {
                return Result<string?>.Failure(await MapErrorAsync(resp, ct).ConfigureAwait(false));
            }

            var dto = await resp.Content
                .ReadFromJsonAsync<QrResponse>(JsonOptions, ct)
                .ConfigureAwait(false);

            return Result<string?>.Success(string.IsNullOrWhiteSpace(dto?.DeviceLinkUrl) ? null : dto!.DeviceLinkUrl);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Result<string?>.Failure(ApiError.Cancelled("QR refresh cancelled."));
        }
        catch (Exception ex) when (ex is OperationCanceledException or TimeoutRejectedException)
        {
            return Result<string?>.Failure(ApiError.Timeout("QR refresh timed out.", ex.Message));
        }
        catch (HttpRequestException ex)
        {
            return Result<string?>.Failure(ApiError.Network("QR refresh network error.", ex.Message));
        }
    }

    // ── USB hardware-token web login (M9.B) ──────────────────────────────────
    // No first-party `/api/*` equivalent exists (there is no `/token/challenge`
    // or `/token/verify` on the web backend). Surfaced as an explicit, honest
    // failure so the "Токен" login tab degrades cleanly instead of 404-ing.

    public Task<Result<WebTokenChallenge>> InitiateTokenChallengeAsync(CancellationToken ct = default)
        => Task.FromResult(Result<WebTokenChallenge>.Failure(
            ApiError.Internal("token_login_not_available_on_first_party_backend")));

    public Task<Result<WebTokenLoginResult>> VerifyTokenAsync(
        Guid sessionId,
        string certPem,
        byte[] signature,
        WebTokenSignatureAlg signatureAlg,
        CancellationToken ct = default)
        => Task.FromResult(Result<WebTokenLoginResult>.Failure(
            ApiError.Internal("token_login_not_available_on_first_party_backend")));

    public async Task<Result> LogoutAsync(CancellationToken ct = default)
    {
        // The work area's `session_token` is a server session: end it there
        // (best-effort — offline, the local wipe below still happens), then
        // wipe local state. Bearer, not the cookie: the handler keeps no
        // cookies, and a cookie write without Origin is refused as CSRF.
        // ponytail: revokes the token handed over at sign-in; a session_token
        // the web rotated later (tenant switch) lives on until it expires.
        if (WorkAreaToken(_sessions.Current?.WorkAreaCookie) is { } token)
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/logout");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                using var response = await _http.SendAsync(request, ct).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or TimeoutRejectedException)
            {
                _logger.LogInformation("Server sign-out not reached: {Reason}", ex.GetType().Name);
            }
        }
        _identity.Clear();
        await _sessions.ClearAsync(ct).ConfigureAwait(false);
        return Result.Success();
    }

    /// The value of a `Set-Cookie: session_token=…; …` header.
    private static string? WorkAreaToken(string? setCookie)
    {
        var prefix = WorkAreaCookieName + "=";
        if (setCookie is null || !setCookie.StartsWith(prefix, StringComparison.Ordinal))
        {
            return null;
        }
        var end = setCookie.IndexOf(';', StringComparison.Ordinal);
        var value = end < 0 ? setCookie[prefix.Length..] : setCookie[prefix.Length..end];
        return value.Length > 0 ? value : null;
    }

    private static Result<WebAuthSession> BuildSession(PlatformStartResponse? dto, bool deviceLinkFromQr)
    {
        if (dto is null || string.IsNullOrWhiteSpace(dto.SessionId))
        {
            return Result<WebAuthSession>.Failure(ApiError.Internal("Backend returned empty session."));
        }
        if (!Guid.TryParse(dto.SessionId, out var sid))
        {
            return Result<WebAuthSession>.Failure(ApiError.Internal("Backend session id was not a UUID."));
        }

        // QR mode draws the device link the start returned. Push mode: no QR.
        var deviceLink = deviceLinkFromQr && !string.IsNullOrWhiteSpace(dto.DeviceLinkUrl)
            ? dto.DeviceLinkUrl
            : null;

        return Result<WebAuthSession>.Success(new WebAuthSession(
            sid,
            dto.VerificationCode ?? string.Empty,
            // The flow token, echoed on every poll — see PollAsync.
            dto.FlowToken ?? string.Empty,
            // The server's own deadline when it gives one (the widget's countdown).
            DateTimeOffset.TryParse(dto.ExpiresAt, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var expires)
                ? expires
                : DateTimeOffset.UtcNow.Add(SessionTtl),
            deviceLink,
            QrRefresh: deviceLink is not null && dto.QrRefresh,
            Mock: dto.Mock));
    }

    private WebAuthSessionStatus MapStatus(Guid sessionId, PollResponse dto)
    {
        // Platform session states (backend/internal/workspace/identity/eid):
        //   RUNNING (keep polling) | COMPLETE | EXPIRED | REFUSED
        var state = (dto.State ?? string.Empty).ToUpperInvariant();

        if (state == "COMPLETE" && dto.Identity is { } person)
        {
            // First-party bridge: identity arrives inline; there is no bearer.
            // Synthesize a stable-per-session token + user id and cache the
            // profile so UserProfileService.GetMeAsync can serve it.
            //
            // The names arrive in Mongolian, so nothing has to un-transliterate
            // the Latin subject of the certificate any more.
            var userId = Guid.NewGuid();
            var mongolian = string.Join(' ', new[] { person.LastName, person.FirstName }
                .Where(part => !string.IsNullOrWhiteSpace(part)));
            var latin = string.Join(' ', new[] { person.LastNameEn, person.FirstNameEn }
                .Where(part => !string.IsNullOrWhiteSpace(part)));

            _identity.Set(new UserProfile(
                userId,
                person.CivilId ?? string.Empty,
                mongolian,
                FullNameLatin: latin,
                // The sign-in floor is ADVANCED (`EID_CERT_LEVEL`); claiming
                // QUALIFIED here would assert something nobody checked.
                KycLevel: "ADVANCED",
                Status: "active",
                CreatedAt: DateTimeOffset.UtcNow));

            return new WebAuthSessionStatus(
                WebAuthState.Confirmed,
                SessionToken: sessionId.ToString("D"),
                UserId: userId,
                FailureReason: null,
                ExpiresAt: DateTimeOffset.UtcNow.Add(SessionTtl));
        }

        if (state == "EXPIRED")
        {
            return new WebAuthSessionStatus(WebAuthState.Expired, null, null, "timeout", null);
        }

        if (state == "REFUSED")
        {
            return new WebAuthSessionStatus(WebAuthState.Failed, null, null, "user_refused", null);
        }

        if (state == "COMPLETE")
        {
            // COMPLETE with no citizen block: e-ID finished, verification did not.
            return new WebAuthSessionStatus(WebAuthState.Failed, null, null, "verification_failed", null);
        }

        // RUNNING / anything transient → keep polling.
        return new WebAuthSessionStatus(WebAuthState.Pushed, null, null, null, null);
    }

    private static async Task<ApiError> MapErrorAsync(HttpResponseMessage resp, CancellationToken ct)
    {
        string? body = null;
        BackendError? parsed = null;
        try
        {
            body = await resp.Content.ReadAsStringAsync(ct).ConfigureAwait(false);
            if (body.Length > 0)
            {
                try { parsed = JsonSerializer.Deserialize<BackendError>(body, JsonOptions); }
                catch (JsonException) { }
            }
        }
        catch { }

        var msg = string.IsNullOrWhiteSpace(parsed?.Error) ? body : parsed!.Error;

        return resp.StatusCode switch
        {
            HttpStatusCode.NotFound          => ApiError.NotFound(msg ?? "not_found", body),
            HttpStatusCode.BadRequest        => ApiError.BadRequest(msg ?? "invalid_body", body),
            HttpStatusCode.Unauthorized      => ApiError.Unauthorized(msg ?? "unauthenticated", body),
            (HttpStatusCode)429              => ApiError.BadRequest(msg ?? "rate_limited", body),
            HttpStatusCode.RequestTimeout    => ApiError.Timeout(msg ?? "timeout", body),
            _ when (int)resp.StatusCode >= 500 => ApiError.Server(msg ?? $"server_{(int)resp.StatusCode}", body),
            _ => ApiError.Internal(msg ?? $"unexpected_{(int)resp.StatusCode}", body),
        };
    }

    // ── Wire DTOs (camelCase; JsonSerializerDefaults.Web matches case-insensitively) ──

    private sealed record StartBody(
        [property: JsonPropertyName("callbackUrl")] string CallbackUrl);

    private sealed record StartByIdBody(
        [property: JsonPropertyName("national_id")] string NationalId,
        [property: JsonPropertyName("callbackUrl")] string CallbackUrl);

    private sealed record MockApproveBody(
        [property: JsonPropertyName("session_id")] string SessionId);

    private sealed record PollBody(
        [property: JsonPropertyName("session_id")] string SessionId,
        [property: JsonPropertyName("flow_token")] string FlowToken);

    /// Shape of /api/v1/auth/eid/start and …/start-id (Go core: eid.StartResult).
    private sealed record PlatformStartResponse(
        [property: JsonPropertyName("session_id")] string? SessionId,
        [property: JsonPropertyName("device_link_url")] string? DeviceLinkUrl,
        [property: JsonPropertyName("verification_code")] string? VerificationCode,
        [property: JsonPropertyName("flow_token")] string? FlowToken = null,
        [property: JsonPropertyName("qr_refresh")] bool QrRefresh = false,
        [property: JsonPropertyName("mock")] bool Mock = false,
        [property: JsonPropertyName("expires_at")] string? ExpiresAt = null);

    private sealed record QrResponse(
        [property: JsonPropertyName("device_link_url")] string? DeviceLinkUrl);

    private sealed record PollResponse(
        [property: JsonPropertyName("state")] string? State,
        [property: JsonPropertyName("identity")] PollIdentity? Identity);

    private sealed record PollIdentity(
        [property: JsonPropertyName("civil_id")] string? CivilId,
        [property: JsonPropertyName("reg_number")] string? RegNumber,
        [property: JsonPropertyName("first_name")] string? FirstName,
        [property: JsonPropertyName("last_name")] string? LastName,
        [property: JsonPropertyName("first_name_en")] string? FirstNameEn,
        [property: JsonPropertyName("last_name_en")] string? LastNameEn,
        [property: JsonPropertyName("certificate_serial")] string? CertificateSerial);

    private sealed record BackendError(
        [property: JsonPropertyName("error")] string? Error);
}
