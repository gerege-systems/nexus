using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Domain.Primitives;
using NexusDesktop.Domain.Tokens;
using Microsoft.Extensions.Logging;

namespace NexusDesktop.Infrastructure.Tokens.Cng;

[SupportedOSPlatform("windows")]
internal sealed class WindowsCngTokenSession : ITokenSession
{
    private readonly X509Certificate2 _cert;
    private readonly ILogger _logger;
    private bool _disposed;

    public WindowsCngTokenSession(TokenInfo info, X509Certificate2 cert, ILogger logger)
    {
        Info = info;
        _cert = cert;
        _logger = logger;
    }

    public TokenInfo Info { get; }

    public bool IsLoggedIn => true; // OS handles PIN on first signing call.

    public Task<Result> LoginAsync(string pin, CancellationToken ct = default)
    {
        _ = pin;
        return Task.FromResult(Result.Success());
    }

    public Task<Result> LogoutAsync(CancellationToken ct = default) =>
        Task.FromResult(Result.Success());

    public Task<Result<IReadOnlyList<TokenObject>>> ListObjectsAsync(CancellationToken ct = default)
    {
        var objects = new List<TokenObject>(2);
        WindowsCngTokenProvider.TryGetCngKey(_cert, out var key, out var alg);
        using (key)
        {
            var keyAlg = alg == CngAlgorithm.ECDsaP256 || alg == CngAlgorithm.ECDsaP384 || alg == CngAlgorithm.ECDsaP521
                ? "EC"
                : "RSA";
            var bits = GetKeyBits();
            objects.Add(new TokenObject(
                Id: Info.Id,
                Label: _cert.GetNameInfo(X509NameType.SimpleName, false),
                Kind: TokenObjectKind.PrivateKey,
                KeyAlgorithm: keyAlg,
                KeyBits: bits,
                CanSign: true,
                CanDecrypt: keyAlg == "RSA"));
            objects.Add(new TokenObject(
                Id: _cert.Thumbprint,
                Label: _cert.Subject,
                Kind: TokenObjectKind.Certificate,
                KeyAlgorithm: keyAlg,
                KeyBits: bits,
                CanSign: false,
                CanDecrypt: false));
        }
        return Task.FromResult(Result<IReadOnlyList<TokenObject>>.Success((IReadOnlyList<TokenObject>)objects));
    }

    public Task<Result<byte[]>> ReadCertificateAsync(string objectId, CancellationToken ct = default)
    {
        if (objectId == _cert.Thumbprint || objectId == Info.Id)
        {
            return Task.FromResult(Result<byte[]>.Success(_cert.Export(X509ContentType.Cert)));
        }
        return Task.FromResult(Result<byte[]>.Failure(ApiError.NotFound("not_found")));
    }

    public Task<Result<byte[]>> SignAsync(string keyId, byte[] data, SigningAlg algorithm, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(data);
        try
        {
            var hash = ComputeHash(data, algorithm);
            using var rsa = _cert.GetRSAPrivateKey();
            using var ec = _cert.GetECDsaPrivateKey();
            if (rsa is not null && IsRsaAlg(algorithm))
            {
                var sig = rsa.SignHash(hash, HashAlgFromAlg(algorithm), RSASignaturePadding.Pkcs1);
                return Task.FromResult(Result<byte[]>.Success(sig));
            }
            if (ec is not null && IsEcAlg(algorithm))
            {
                var sig = ec.SignHash(hash);
                return Task.FromResult(Result<byte[]>.Success(sig));
            }
            return Task.FromResult(Result<byte[]>.Failure(ApiError.BadRequest(
                "algorithm_key_mismatch",
                $"Cert key type does not match {algorithm}.")));
        }
        catch (CryptographicException ex) when (ex.HResult == unchecked((int)0x80090027))
        {
            return Task.FromResult(Result<byte[]>.Failure(ApiError.Unauthorized("pin_required", ex.Message)));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "CNG sign failed");
            return Task.FromResult(Result<byte[]>.Failure(ApiError.Internal("cng_sign_failed", ex.Message)));
        }
    }

    private int GetKeyBits()
    {
        try
        {
            using var rsa = _cert.GetRSAPublicKey();
            if (rsa is not null) return rsa.KeySize;
            using var ec = _cert.GetECDsaPublicKey();
            if (ec is not null) return ec.KeySize;
        }
        catch { }
        return 0;
    }

    private static byte[] ComputeHash(byte[] data, SigningAlg alg)
    {
        HashAlgorithmName name = HashAlgFromAlg(alg);
        return name.Name switch
        {
            nameof(HashAlgorithmName.SHA256) => SHA256.HashData(data),
            nameof(HashAlgorithmName.SHA384) => SHA384.HashData(data),
            nameof(HashAlgorithmName.SHA512) => SHA512.HashData(data),
            _ => SHA256.HashData(data),
        };
    }

    private static HashAlgorithmName HashAlgFromAlg(SigningAlg alg) => alg switch
    {
        SigningAlg.Sha256WithRsa or SigningAlg.EcdsaSha256 => HashAlgorithmName.SHA256,
        SigningAlg.Sha384WithRsa or SigningAlg.EcdsaSha384 => HashAlgorithmName.SHA384,
        SigningAlg.Sha512WithRsa or SigningAlg.EcdsaSha512 => HashAlgorithmName.SHA512,
        _ => HashAlgorithmName.SHA256,
    };

    private static bool IsRsaAlg(SigningAlg a) =>
        a is SigningAlg.Sha256WithRsa or SigningAlg.Sha384WithRsa or SigningAlg.Sha512WithRsa;

    private static bool IsEcAlg(SigningAlg a) =>
        a is SigningAlg.EcdsaSha256 or SigningAlg.EcdsaSha384 or SigningAlg.EcdsaSha512;

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _cert.Dispose();
    }

    public ValueTask DisposeAsync()
    {
        Dispose();
        return ValueTask.CompletedTask;
    }
}
