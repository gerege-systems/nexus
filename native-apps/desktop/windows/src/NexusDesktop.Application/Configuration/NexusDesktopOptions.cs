using System.ComponentModel.DataAnnotations;

namespace NexusDesktop.Application.Configuration;

public sealed class NexusDesktopOptions
{
    public const string SectionName = "NexusDesktop";

    [Required]
    public BackendOptions Backend { get; init; } = new();

    [Required]
    public SecurityOptions Security { get; init; } = new();

    [Required]
    public LocalizationOptions Localization { get; init; } = new();
}

public sealed class BackendOptions
{
    [Required, Url]
    public string BaseUrl { get; init; } = string.Empty;

    [Range(1, 600)]
    public int RequestTimeoutSeconds { get; init; } = 60;

    [Range(1000, 60000)]
    public int LongPollTimeoutMs { get; init; } = 25_000;

    public IReadOnlyList<string> CertificateSpkiPins { get; init; } = Array.Empty<string>();
}

public sealed class SecurityOptions
{
    public bool RequireCertificatePinning { get; init; } = true;

    [Range(60, 3600)]
    public int IdleTimeoutSeconds { get; init; } = 900;
}

public sealed class LocalizationOptions
{
    public string DefaultCulture { get; init; } = "mn-MN";

    public IReadOnlyList<string> SupportedCultures { get; init; } = new[] { "mn-MN", "en-US" };
}
