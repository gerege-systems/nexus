using System.Net;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Application.Configuration;
using NexusDesktop.Infrastructure.Audit;
using NexusDesktop.Infrastructure.Auth;
using NexusDesktop.Infrastructure.Security.Idle;
using NexusDesktop.Infrastructure.Security.Startup;
using NexusDesktop.Infrastructure.Security.Tls;
using NexusDesktop.Infrastructure.Security.Vault;
using NexusDesktop.Infrastructure.Time;
using NexusDesktop.Infrastructure.Tokens;
using NexusDesktop.Infrastructure.Tokens.Cng;
using NexusDesktop.Infrastructure.Tokens.Pkcs11;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly;

namespace NexusDesktop.Infrastructure;

public static class DependencyInjection
{
    public const string BackendHttpClientName = "NexusDesktop.Backend";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<SecretVaultOptions>()
            .Bind(configuration.GetSection(SecretVaultOptions.SectionName));

        services.AddSingleton<IClock, SystemClock>();
        // First-party identity bridge (see BACKEND-INTEGRATION.md): /api/status
        // returns name+idNumber inline (no bearer / no /me), stashed here by
        // CitizenAuthService and served by UserProfileService.
        services.AddSingleton<ISessionIdentityCache, SessionIdentityCache>();
        services.AddSingleton<ISecretVault, DataProtectionSecretVault>();
        services.AddSingleton<IWebSessionStore, WebSessionStore>();
        services.AddSingleton<IAuditLog, FileAuditLog>();
        services.AddSingleton<IIdleLockService, IdleLockService>();
        services.AddSingleton<IStartupProbe, StartupProbe>();

        // Crypto-token providers — registry filters by IsAvailable per scan.
        services.AddSingleton<ICryptoTokenProvider, WindowsCngTokenProvider>();

        // PKCS#11 — one provider PER discovered module DLL. Different
        // cards need different modules: opensc-pkcs11 covers a curated
        // list (PIV, OpenPGP, GIDS, certain Feitian variants), while
        // eps2003csp11 only knows Feitian ePass2003. Loading a single
        // module is fragile — a Feitian ePass2003 token that OpenSC
        // doesn't recognize would simply disappear from the UI. By
        // registering each candidate independently, the discovery list
        // contains tokens from whichever module recognizes the physical
        // card.
        var tokenOpts = configuration
            .GetSection($"{NexusDesktopOptions.SectionName}:{nameof(NexusDesktopOptions.Tokens)}")
            .Get<TokenOptions>() ?? new TokenOptions();
        var modulePaths = Pkcs11TokenProvider.ResolveAllModulePaths(tokenOpts);
        if (modulePaths.Count == 0)
        {
            // No module found — register one provider that reports
            // IsAvailable=false so the UI still shows a "PKCS#11" entry
            // (and surfaces the misconfiguration cleanly).
            services.AddSingleton<ICryptoTokenProvider, Pkcs11TokenProvider>();
        }
        else
        {
            foreach (var path in modulePaths)
            {
                var captured = path;
                services.AddSingleton<ICryptoTokenProvider>(sp =>
                    new Pkcs11TokenProvider(captured, sp.GetRequiredService<ILogger<Pkcs11TokenProvider>>()));
            }
        }

        services.AddSingleton<ITokenRegistry, TokenRegistry>();

        // First-party trust model (see desktop/windows-app/BACKEND-INTEGRATION.md).
        // This app is a first-party client of the e-ID Mongolia WEB backend and
        // talks to its public `/api/*` routes exactly like a browser — it holds
        // NO RP secret, NO device HMAC secret, and NO long-lived bearer token.
        services
            .AddHttpClient(BackendHttpClientName, (sp, client) =>
            {
                var opts = sp.GetRequiredService<IOptions<NexusDesktopOptions>>().Value;
                client.BaseAddress = new Uri(opts.Backend.BaseUrl, UriKind.Absolute);
                client.Timeout = TimeSpan.FromSeconds(opts.Backend.RequestTimeoutSeconds);
                client.DefaultRequestHeaders.UserAgent.ParseAdd($"NexusDesktop-Windows/0.1");
                client.DefaultRequestHeaders.AcceptLanguage.ParseAdd(opts.Localization.DefaultCulture);
                // Иргэн утсан дээрээ session-ийг "e-ID Desktop" гэж харна ("Demo Bank" биш).
                // X-Eid-Client header БАЙХГҮЙ (macOS/iOS/Android-той ижил): платформ дээр
                // RP НЭГ бөгөөд эдгээр апп бүгд түүний өөрийн клиент — web тал одоо
                // header-ээр RP сонгодоггүй (rpclient.ts § RP_SELF).
            })
            .ConfigurePrimaryHttpMessageHandler(BuildPrimaryHandler)
            .AddStandardResilienceHandler()
            .Configure((resilience, sp) =>
            {
                var opts = sp.GetRequiredService<IOptions<NexusDesktopOptions>>().Value;
                // The e-ID poll is held up to LongPollTimeoutMs server-side, so an
                // attempt must outlast it; the defaults (10s per attempt, 30s in
                // all) cut every poll short.
                var attempt = TimeSpan.FromMilliseconds(opts.Backend.LongPollTimeoutMs) + TimeSpan.FromSeconds(10);
                resilience.AttemptTimeout.Timeout = attempt;
                resilience.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(Math.Max(opts.Backend.RequestTimeoutSeconds, attempt.TotalSeconds + 5));
                resilience.CircuitBreaker.SamplingDuration = attempt * 2;
                // A retried POST opens a second e-ID session or pushes twice to
                // the citizen's phone.
                var retryable = resilience.Retry.ShouldHandle;
                resilience.Retry.ShouldHandle = args =>
                    args.Context.GetRequestMessage()?.Method is { } method
                        && (method == HttpMethod.Get || method == HttpMethod.Head || method == HttpMethod.Options)
                        ? retryable(args)
                        : PredicateResult.False();
            });

        services.AddSingleton<ICitizenAuthService>(sp =>
        {
            var factory = sp.GetRequiredService<IHttpClientFactory>();
            var http = factory.CreateClient(BackendHttpClientName);
            return new CitizenAuthService(
                http,
                sp.GetRequiredService<IWebSessionStore>(),
                sp.GetRequiredService<ISessionIdentityCache>(),
                sp.GetRequiredService<ILogger<CitizenAuthService>>());
        });

        // First-party: profile is served from the identity cache populated by
        // CitizenAuthService (no `/me` endpoint), so no HttpClient is needed.
        services.AddSingleton<IUserProfileService>(sp =>
            new UserProfileService(sp.GetRequiredService<ISessionIdentityCache>()));

        return services;
    }

    private static HttpMessageHandler BuildPrimaryHandler(IServiceProvider sp)
    {
        var opts = sp.GetRequiredService<IOptions<NexusDesktopOptions>>().Value;
        var validator = new SpkiPinValidator(opts.Backend.CertificateSpkiPins);

        var handler = new SocketsHttpHandler
        {
            AutomaticDecompression = DecompressionMethods.All,
            AllowAutoRedirect = false,
            UseCookies = false,
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
            ConnectTimeout = TimeSpan.FromSeconds(10),
            SslOptions = new System.Net.Security.SslClientAuthenticationOptions
            {
                // TLS 1.2 stays allowed: Windows 10 (the declared OS floor) has no
                // usable TLS 1.3 in SChannel. Anything older is refused.
                EnabledSslProtocols =
                    System.Security.Authentication.SslProtocols.Tls12 | System.Security.Authentication.SslProtocols.Tls13,
            },
        };

        if (opts.Security.RequireCertificatePinning)
        {
            // Pinning asked for with nothing to pin against used to fall through
            // to system trust without a word. It refuses instead, and says so:
            // a build whose pin list was emptied is a misconfiguration to find
            // at the first sign-in, not a client that quietly stopped pinning.
            var logger = sp.GetRequiredService<ILogger<SpkiPinValidator>>();
            if (!validator.HasPins)
            {
                logger.LogError("Security:RequireCertificatePinning is on but Backend:CertificateSpkiPins is empty; every backend call will be refused.");
            }

            handler.SslOptions.RemoteCertificateValidationCallback =
                (_, certificate, chain, sslErrors) =>
                {
                    var leaf = certificate switch
                    {
                        System.Security.Cryptography.X509Certificates.X509Certificate2 x2 => x2,
                        not null => new System.Security.Cryptography.X509Certificates.X509Certificate2(certificate),
                        _ => null,
                    };
                    var accepted = validator.HasPins && validator.Validate(leaf, chain, sslErrors);
                    if (!accepted)
                    {
                        logger.LogError(
                            "Backend TLS connection refused (policy errors: {PolicyErrors}). With none, no certificate of the chain matches Backend:CertificateSpkiPins.",
                            sslErrors);
                    }

                    return accepted;
                };
        }

        return handler;
    }
}
