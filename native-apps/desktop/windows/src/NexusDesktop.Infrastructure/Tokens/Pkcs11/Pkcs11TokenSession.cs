using System.Globalization;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Domain.Primitives;
using NexusDesktop.Domain.Tokens;
using Microsoft.Extensions.Logging;
using Net.Pkcs11Interop.Common;
using Net.Pkcs11Interop.HighLevelAPI;

namespace NexusDesktop.Infrastructure.Tokens.Pkcs11;

internal sealed class Pkcs11TokenSession : ITokenSession
{
    private readonly ISession _session;
    private readonly ILogger _logger;
    private bool _disposed;

    public Pkcs11TokenSession(TokenInfo info, ISession session, ILogger logger)
    {
        Info = info;
        _session = session;
        _logger = logger;
    }

    public TokenInfo Info { get; }

    public bool IsLoggedIn { get; private set; }

    /// True once any C_Login attempt (success OR fail) has been made on
    /// this session. Used to gate the eps2003csp11.dll first-call quirk
    /// workaround — see LoginAsync.
    private bool _loginAttempted;

    public Task<Result> LoginAsync(string pin, CancellationToken ct = default)
    {
        var firstAttempt = !_loginAttempted;
        try
        {
            _loginAttempted = true;
            _session.Login(CKU.CKU_USER, Encoding.UTF8.GetBytes(pin));
            IsLoggedIn = true;
            return Task.FromResult(Result.Success());
        }
        catch (Pkcs11Exception ex) when (ex.RV == CKR.CKR_PIN_INCORRECT && firstAttempt)
        {
            // Feitian eps2003csp11.dll quirk — the very first C_Login on
            // a freshly-opened session sometimes returns
            // CKR_PIN_INCORRECT even when the PIN is correct. A single
            // immediate retry succeeds reliably. We gate this on
            // _loginAttempted so a genuinely wrong PIN typed twice
            // (which arrives as two sequential LoginAsync calls) still
            // surfaces as pin_incorrect on the SECOND user-visible
            // attempt — only the very first interaction gets the auto-
            // retry, costing at most one extra counter decrement in the
            // rare case of a real first-time mistype (mitigated by: a
            // successful C_Login resets the PIN retry counter on the
            // card per the PKCS#11 spec).
            _logger.LogInformation(
                "First C_Login returned CKR_PIN_INCORRECT; retrying once to work around eps2003csp11.dll quirk");
            try
            {
                _session.Login(CKU.CKU_USER, Encoding.UTF8.GetBytes(pin));
                IsLoggedIn = true;
                return Task.FromResult(Result.Success());
            }
            catch (Pkcs11Exception retryEx) when (retryEx.RV == CKR.CKR_PIN_INCORRECT)
            {
                return Task.FromResult(Result.Failure(ApiError.Unauthorized("pin_incorrect")));
            }
            catch (Pkcs11Exception retryEx) when (retryEx.RV == CKR.CKR_PIN_LOCKED)
            {
                return Task.FromResult(Result.Failure(ApiError.Unauthorized("pin_locked")));
            }
            catch (Pkcs11Exception retryEx)
            {
                return Task.FromResult(Result.Failure(ApiError.Unauthorized("login_failed", retryEx.Message)));
            }
        }
        catch (Pkcs11Exception ex) when (ex.RV == CKR.CKR_PIN_INCORRECT)
        {
            return Task.FromResult(Result.Failure(ApiError.Unauthorized("pin_incorrect")));
        }
        catch (Pkcs11Exception ex) when (ex.RV == CKR.CKR_PIN_LOCKED)
        {
            return Task.FromResult(Result.Failure(ApiError.Unauthorized("pin_locked")));
        }
        catch (Pkcs11Exception ex)
        {
            return Task.FromResult(Result.Failure(ApiError.Unauthorized("login_failed", ex.Message)));
        }
    }

    public Task<Result> LogoutAsync(CancellationToken ct = default)
    {
        try
        {
            if (IsLoggedIn) _session.Logout();
            IsLoggedIn = false;
            return Task.FromResult(Result.Success());
        }
        catch (Pkcs11Exception ex)
        {
            return Task.FromResult(Result.Failure(ApiError.Internal("logout_failed", ex.Message)));
        }
    }

    public Task<Result<IReadOnlyList<TokenObject>>> ListObjectsAsync(CancellationToken ct = default)
    {
        try
        {
            var results = new List<TokenObject>();
            // Private keys
            FindObjects(CKO.CKO_PRIVATE_KEY, results);
            // Public keys
            FindObjects(CKO.CKO_PUBLIC_KEY, results);
            // Certificates
            FindObjects(CKO.CKO_CERTIFICATE, results);
            return Task.FromResult(Result<IReadOnlyList<TokenObject>>.Success((IReadOnlyList<TokenObject>)results));
        }
        catch (Pkcs11Exception ex)
        {
            _logger.LogWarning(ex, "PKCS#11 list objects failed");
            return Task.FromResult(Result<IReadOnlyList<TokenObject>>.Failure(ApiError.Internal("list_failed", ex.Message)));
        }
    }

    public Task<Result<byte[]>> ReadCertificateAsync(string objectId, CancellationToken ct = default)
    {
        try
        {
            var template = new List<IObjectAttribute>
            {
                _session.Factories.ObjectAttributeFactory.Create(CKA.CKA_CLASS, CKO.CKO_CERTIFICATE),
                _session.Factories.ObjectAttributeFactory.Create(CKA.CKA_ID, HexToBytes(objectId)),
            };
            var found = _session.FindAllObjects(template);
            if (found.Count == 0)
            {
                return Task.FromResult(Result<byte[]>.Failure(ApiError.NotFound("cert_not_found")));
            }
            var attrs = _session.GetAttributeValue(found[0], new List<CKA> { CKA.CKA_VALUE });
            return Task.FromResult(Result<byte[]>.Success(attrs[0].GetValueAsByteArray()));
        }
        catch (Pkcs11Exception ex)
        {
            return Task.FromResult(Result<byte[]>.Failure(ApiError.Internal("read_cert_failed", ex.Message)));
        }
    }

    public Task<Result<byte[]>> SignAsync(string keyId, byte[] data, SigningAlg algorithm, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(data);
        if (!IsLoggedIn)
        {
            return Task.FromResult(Result<byte[]>.Failure(ApiError.Unauthorized("not_logged_in")));
        }
        try
        {
            var template = new List<IObjectAttribute>
            {
                _session.Factories.ObjectAttributeFactory.Create(CKA.CKA_CLASS, CKO.CKO_PRIVATE_KEY),
                _session.Factories.ObjectAttributeFactory.Create(CKA.CKA_ID, HexToBytes(keyId)),
            };
            var found = _session.FindAllObjects(template);
            if (found.Count == 0)
            {
                return Task.FromResult(Result<byte[]>.Failure(ApiError.NotFound("key_not_found")));
            }
            var key = found[0];
            var mech = _session.Factories.MechanismFactory.Create(MechanismFromAlg(algorithm));
            var sig = _session.Sign(mech, key, data);
            return Task.FromResult(Result<byte[]>.Success(sig));
        }
        catch (Pkcs11Exception ex)
        {
            return Task.FromResult(Result<byte[]>.Failure(ApiError.Internal("sign_failed", ex.Message)));
        }
    }

    private void FindObjects(CKO klass, List<TokenObject> sink)
    {
        var template = new List<IObjectAttribute>
        {
            _session.Factories.ObjectAttributeFactory.Create(CKA.CKA_CLASS, klass),
        };
        var found = _session.FindAllObjects(template);
        foreach (var obj in found)
        {
            try
            {
                var requested = new List<CKA> { CKA.CKA_ID, CKA.CKA_LABEL };
                if (klass != CKO.CKO_CERTIFICATE)
                {
                    requested.Add(CKA.CKA_KEY_TYPE);
                    requested.Add(CKA.CKA_SIGN);
                    requested.Add(CKA.CKA_DECRYPT);
                }
                var attrs = _session.GetAttributeValue(obj, requested);
                var id = SafeHex(attrs[0]);
                var label = SafeString(attrs[1]);
                var keyAlg = "?";
                int bits = 0;
                bool canSign = false, canDecrypt = false;
                if (klass != CKO.CKO_CERTIFICATE && attrs.Count >= 3)
                {
                    try
                    {
                        var keyType = (CKK)attrs[2].GetValueAsUlong();
                        keyAlg = keyType switch
                        {
                            CKK.CKK_RSA => "RSA",
                            CKK.CKK_EC  => "EC",
                            _           => keyType.ToString(),
                        };
                    }
                    catch { }
                    if (attrs.Count >= 4) { try { canSign = attrs[3].GetValueAsBool(); } catch { } }
                    if (attrs.Count >= 5) { try { canDecrypt = attrs[4].GetValueAsBool(); } catch { } }
                }
                else
                {
                    keyAlg = "X.509";
                }
                var kind = klass switch
                {
                    CKO.CKO_PRIVATE_KEY => TokenObjectKind.PrivateKey,
                    CKO.CKO_PUBLIC_KEY  => TokenObjectKind.PublicKey,
                    CKO.CKO_CERTIFICATE => TokenObjectKind.Certificate,
                    _                   => TokenObjectKind.Data,
                };
                sink.Add(new TokenObject(id, label, kind, keyAlg, bits, canSign, canDecrypt));
            }
            catch (Pkcs11Exception ex)
            {
                _logger.LogDebug(ex, "Skipping unreadable object");
            }
        }
    }

    private static CKM MechanismFromAlg(SigningAlg alg) => alg switch
    {
        SigningAlg.Sha256WithRsa => CKM.CKM_SHA256_RSA_PKCS,
        SigningAlg.Sha384WithRsa => CKM.CKM_SHA384_RSA_PKCS,
        SigningAlg.Sha512WithRsa => CKM.CKM_SHA512_RSA_PKCS,
        SigningAlg.EcdsaSha256   => CKM.CKM_ECDSA_SHA256,
        SigningAlg.EcdsaSha384   => CKM.CKM_ECDSA_SHA384,
        SigningAlg.EcdsaSha512   => CKM.CKM_ECDSA_SHA512,
        _                        => CKM.CKM_SHA256_RSA_PKCS,
    };

    private static byte[] HexToBytes(string hex)
    {
        if (string.IsNullOrEmpty(hex)) return Array.Empty<byte>();
        if (hex.Length % 2 != 0) hex = "0" + hex;
        return Convert.FromHexString(hex);
    }

    private static string SafeHex(IObjectAttribute attr)
    {
        try
        {
            var bytes = attr.GetValueAsByteArray();
            return bytes is null ? string.Empty : Convert.ToHexString(bytes);
        }
        catch { return string.Empty; }
    }

    private static string SafeString(IObjectAttribute attr)
    {
        try { return attr.GetValueAsString() ?? string.Empty; }
        catch { return string.Empty; }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        try { if (IsLoggedIn) _session.Logout(); } catch { }
        _session.Dispose();
    }

    public ValueTask DisposeAsync()
    {
        Dispose();
        return ValueTask.CompletedTask;
    }
}
