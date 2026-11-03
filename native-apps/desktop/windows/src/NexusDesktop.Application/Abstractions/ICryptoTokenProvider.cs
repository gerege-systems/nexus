using NexusDesktop.Domain.Primitives;
using NexusDesktop.Domain.Tokens;

namespace NexusDesktop.Application.Abstractions;

public interface ICryptoTokenProvider
{
    /// Stable identifier of this backend, e.g. "windows-cng" or "pkcs11:opensc".
    string Id { get; }

    /// Display name for UI.
    string DisplayName { get; }

    TokenBackend Backend { get; }

    /// True if this provider is available on the current host (DLL loaded,
    /// service running, etc.).
    bool IsAvailable { get; }

    Task<Result<IReadOnlyList<TokenInfo>>> ListTokensAsync(CancellationToken ct = default);

    /// Force the underlying driver to re-enumerate slots so hot-plugged
    /// tokens become visible. Default: no-op (most backends re-scan on
    /// every ListTokensAsync). PKCS#11 modules with a cached slot table
    /// (Feitian eps2003csp11.dll being the canonical offender) override
    /// this to perform a C_Finalize → C_Initialize cycle. Called by
    /// TokenRegistry.DiscoverAllAsync before each scan.
    Task RefreshAsync(CancellationToken ct = default) => Task.CompletedTask;

    /// Opens a session against a specific token. The pin is optional —
    /// Windows CNG ignores it (the OS shows a PIN dialog on first use);
    /// PKCS#11 uses it for C_Login.
    Task<Result<ITokenSession>> OpenSessionAsync(string tokenId, string? pin = null, CancellationToken ct = default);
}

public interface ITokenSession : IAsyncDisposable, IDisposable
{
    TokenInfo Info { get; }

    bool IsLoggedIn { get; }

    Task<Result> LoginAsync(string pin, CancellationToken ct = default);

    Task<Result> LogoutAsync(CancellationToken ct = default);

    Task<Result<IReadOnlyList<TokenObject>>> ListObjectsAsync(CancellationToken ct = default);

    /// Read a DER-encoded X.509 certificate stored on the token.
    Task<Result<byte[]>> ReadCertificateAsync(string objectId, CancellationToken ct = default);

    /// Sign a raw data buffer (the implementation hashes it per `algorithm`).
    /// For PSS / other padding modes, extend this contract.
    Task<Result<byte[]>> SignAsync(string keyId, byte[] data, SigningAlg algorithm, CancellationToken ct = default);
}

/// Multiplexes all configured providers; the UI calls this rather than
/// individual providers.
public interface ITokenRegistry
{
    Task<Result<IReadOnlyList<DiscoveredToken>>> DiscoverAllAsync(CancellationToken ct = default);

    Task<Result<ITokenSession>> OpenAsync(string providerId, string tokenId, string? pin = null, CancellationToken ct = default);
}

public sealed record DiscoveredToken(ICryptoTokenProvider Provider, TokenInfo Info);
