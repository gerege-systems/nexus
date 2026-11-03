using System.Globalization;
using NexusDesktop.Application.Configuration;
using NexusDesktop.Presentation.Services;
using Microsoft.Extensions.Options;
using Microsoft.Windows.ApplicationModel.Resources;
using Windows.Globalization;
using Windows.Storage;

namespace NexusDesktop.Client.Services;

public sealed class LocalizationService : ILocalizationService
{
    private const string SettingsKey = "ui.culture";

    // ResourceManager + ResourceContext let us pin a specific language
    // at lookup time. ResourceLoader caches a context internally and
    // does NOT re-read PrimaryLanguageOverride on the fly — fresh
    // GetString calls still return the bootstrap-time language. Owning
    // the context pins the "Language" qualifier to the startup culture
    // (a choice saved by an earlier version's Settings, else the default).
    private readonly ResourceManager _manager = new();
    private readonly ResourceMap _stringsMap;
    private readonly ResourceContext _context;

    public LocalizationService(IOptions<NexusDesktopOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var loc = options.Value.Localization;
        var supported = loc.SupportedCultures
            .Select(static c => CultureInfo.GetCultureInfo(c))
            .ToArray();

        var persisted = ReadPersisted();
        var culture = persisted is not null && supported.Any(c => c.Name == persisted.Name)
            ? persisted
            : supported.FirstOrDefault(c => c.Name == loc.DefaultCulture) ?? supported[0];

        TrySetPrimaryLanguage(culture.Name);

        // Resource map subtree "Resources" matches the default .resw
        // file name — the same surface ResourceLoader exposes.
        _stringsMap = _manager.MainResourceMap.GetSubtree("Resources");
        _context = _manager.CreateResourceContext();
        _context.QualifierValues["Language"] = culture.Name;
    }

    private static void TrySetPrimaryLanguage(string cultureName)
    {
        try
        {
            ApplicationLanguages.PrimaryLanguageOverride = cultureName;
        }
        catch (InvalidOperationException)
        {
            // Unpackaged apps cannot set PrimaryLanguageOverride; the OS-derived
            // PrimaryLanguageOverride defaults to user system language. This is fine
            // for dev; in M8 (MSIX) the package context will make this succeed.
        }
        catch (NotImplementedException)
        {
        }
    }

    public string GetString(string key)
    {
        try
        {
            var candidate = _stringsMap.TryGetValue(key, _context);
            var value = candidate?.ValueAsString ?? string.Empty;
            return string.IsNullOrEmpty(value) ? key : value;
        }
        catch
        {
            return key;
        }
    }

    private static CultureInfo? ReadPersisted()
    {
        try
        {
            if (ApplicationData.Current.LocalSettings.Values.TryGetValue(SettingsKey, out var raw)
                && raw is string s
                && !string.IsNullOrWhiteSpace(s))
            {
                return CultureInfo.GetCultureInfo(s);
            }
        }
        catch
        {
            // ApplicationData not available for unpackaged + unsupported scenarios.
        }
        return null;
    }
}
