using System.Globalization;
using System.Text.Json;

namespace NexusGeregeDesktop.Presentation.Shell;

/// <summary>A web origin: scheme, host and effective port.</summary>
public readonly record struct WebOrigin(string Scheme, string Host, int Port)
{
    private static readonly HashSet<string> LoopbackHosts = new(StringComparer.Ordinal) { "localhost", "127.0.0.1", "::1" };

    /// <summary>
    /// <c>https</c> anywhere, <c>http</c> only on loopback — <c>*.localhost</c>
    /// included, as browsers count it (a local tenant host such as <c>nexus.localhost</c>).
    /// </summary>
    public bool IsTrustworthy =>
        string.Equals(Scheme, "https", StringComparison.Ordinal)
        || (string.Equals(Scheme, "http", StringComparison.Ordinal) && (LoopbackHosts.Contains(Host) || Host.EndsWith(".localhost", StringComparison.Ordinal)));

    /// <summary>The same serialization <c>window.location.origin</c> produces.</summary>
    public override string ToString()
    {
        var defaultPort = string.Equals(Scheme, "https", StringComparison.Ordinal) ? 443 : 80;
        var host = Host.Contains(':', StringComparison.Ordinal) ? "[" + Host + "]" : Host;
        return Port == defaultPort
            ? Scheme + "://" + host
            : Scheme + "://" + host + ":" + Port.ToString(CultureInfo.InvariantCulture);
    }

    /// <summary>Only http/https URLs have an origin here; anything else is null.</summary>
    public static WebOrigin? Parse(string? url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            return null;
        }
        // System.Uri canonicalizes scheme and http(s) host to lower case and
        // fills in the default port.
        var scheme = uri.Scheme;
        if (!string.Equals(scheme, "http", StringComparison.Ordinal) && !string.Equals(scheme, "https", StringComparison.Ordinal))
        {
            return null;
        }
        var host = uri.Host.Trim('[', ']');
        return host.Length == 0 ? null : new WebOrigin(scheme, host, uri.Port);
    }
}

public enum NavigationKind
{
    MainFrame,
    SubFrame,

    /// <summary><c>target="_blank"</c>, <c>window.open</c> — a request for a second web view.</summary>
    NewWindow,
}

public enum NavigationDecision
{
    Allow,
    OpenExternally,
    Drop,
}

/// <summary>
/// The work area's navigation rules — docs/SHELL_CONTRACT.md §8.5–8.6. Same rules
/// as <c>GeregeShellKit/WorkAreaPolicy.swift</c> and Android's <c>WorkAreaPolicy.kt</c>.
/// </summary>
public sealed class WorkAreaPolicy
{
    private static readonly HashSet<string> ExternalSchemes = new(StringComparer.Ordinal) { "http", "https", "mailto", "tel" };

    private readonly HashSet<WebOrigin> _allowed;

    private WorkAreaPolicy(WebOrigin ownOrigin, HashSet<WebOrigin> allowed)
    {
        OwnOrigin = ownOrigin;
        _allowed = allowed;
    }

    /// <summary>The only origin the bridge answers.</summary>
    public WebOrigin OwnOrigin { get; }

    public IReadOnlyCollection<WebOrigin> AllowedOrigins => _allowed;

    /// <summary>Null when the base URL is not a trustworthy origin.</summary>
    public static WorkAreaPolicy? Create(string baseUrl, IEnumerable<string>? authOrigins = null)
    {
        if (WebOrigin.Parse(baseUrl) is not { IsTrustworthy: true } own)
        {
            return null;
        }
        var allowed = new HashSet<WebOrigin> { own };
        foreach (var raw in authOrigins ?? GeneratedShell.AuthOrigins)
        {
            if (WebOrigin.Parse(raw) is { IsTrustworthy: true } origin)
            {
                allowed.Add(origin);
            }
        }
        return new WorkAreaPolicy(own, allowed);
    }

    public NavigationDecision Decide(string? url, NavigationKind kind)
    {
        var scheme = SchemeOf(url);
        switch (kind)
        {
            case NavigationKind.SubFrame:
                return scheme is "about" or "blob" || WebOrigin.Parse(url) is { IsTrustworthy: true }
                    ? NavigationDecision.Allow
                    : NavigationDecision.Drop;
            case NavigationKind.MainFrame:
                if (WebOrigin.Parse(url) is { IsTrustworthy: true } origin && _allowed.Contains(origin))
                {
                    return NavigationDecision.Allow;
                }
                return External(url);
            default:
                return External(url);
        }
    }

    /// <summary>
    /// Bridge messages come from the own origin only — never from an allowed
    /// identity-provider page the main frame navigated to. WebView2 raises
    /// <c>CoreWebView2.WebMessageReceived</c> for the top-level document only.
    /// </summary>
    public bool AcceptsBridgeMessage(string? sourceUrl) =>
        WebOrigin.Parse(sourceUrl) is { } origin && origin == OwnOrigin;

    public static bool CanOpenExternally(string? url)
    {
        var scheme = SchemeOf(url);
        if (scheme is null || !ExternalSchemes.Contains(scheme))
        {
            return false;
        }
        return scheme is not ("http" or "https") || WebOrigin.Parse(url) is not null;
    }

    private static NavigationDecision External(string? url) =>
        CanOpenExternally(url) ? NavigationDecision.OpenExternally : NavigationDecision.Drop;

    private static string? SchemeOf(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) ? uri.Scheme : null;
}

/// <summary>One <c>{id, method, params}</c> envelope from the page, validated.</summary>
public sealed class ShellRequest
{
    private const int MaxMessageLength = 64_000;

    private ShellRequest(string id, string method, JsonElement parameters)
    {
        Id = id;
        Method = method;
        Parameters = parameters;
    }

    public string Id { get; }

    public string Method { get; }

    public JsonElement Parameters { get; }

    /// <summary>Null for anything that is not exactly the envelope the bridge script sends.</summary>
    public static ShellRequest? Parse(string? json)
    {
        if (string.IsNullOrEmpty(json) || json.Length > MaxMessageLength)
        {
            return null;
        }
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object
                || !root.TryGetProperty("id", out var id) || id.ValueKind != JsonValueKind.String
                || !IsToken(id.GetString(), 128, allowDot: false)
                || !root.TryGetProperty("method", out var method) || method.ValueKind != JsonValueKind.String
                || !IsToken(method.GetString(), 64, allowDot: true))
            {
                return null;
            }
            JsonElement parameters;
            if (!root.TryGetProperty("params", out var raw) || raw.ValueKind == JsonValueKind.Null)
            {
                using var empty = JsonDocument.Parse("{}");
                parameters = empty.RootElement.Clone();
            }
            else if (raw.ValueKind == JsonValueKind.Object)
            {
                parameters = raw.Clone();
            }
            else
            {
                return null;
            }
            return new ShellRequest(id.GetString()!, method.GetString()!, parameters);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public string? GetString(string name) =>
        Parameters.ValueKind == JsonValueKind.Object
        && Parameters.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static bool IsToken(string? value, int max, bool allowDot)
    {
        if (string.IsNullOrEmpty(value) || value.Length > max)
        {
            return false;
        }
        foreach (var c in value)
        {
            var ok = c is (>= 'a' and <= 'z') or (>= 'A' and <= 'Z') or (>= '0' and <= '9') or '_' or '-'
                || (allowDot && c == '.');
            if (!ok)
            {
                return false;
            }
        }
        return true;
    }
}

/// <summary>
/// What this shell advertises: exactly the cases <c>PlatformPage.HandleBridgeRequest</c>
/// handles. <c>scripts/check-shell-contract.mjs</c> reads the lists between the markers.
/// </summary>
public sealed record ShellManifest(
    string Platform,
    IReadOnlyList<string> Methods,
    IReadOnlyList<string> Events,
    IReadOnlyList<string> Capabilities)
{
    // shell-manifest:begin windows
    public static readonly ShellManifest WindowsDesktop = new(
        Platform: "windows",
        Methods: new[] { "auth.reLogin", "external.open", "menu.changed", "shell.openPane", "device.identity" },
        Events: Array.Empty<string>(),
        Capabilities: new[] { "external.open", "shell.pane", "device.identity" });
    // shell-manifest:end

    public bool Handles(string method) => Methods.Contains(method, StringComparer.Ordinal);
}

public static class ShellScript
{
    public const string ContractVersion = "1.6";

    private const string ConfigMarker = "/*__GEREGE_SHELL_CONFIG__*/ null";

    /// <summary>The document-start script with this shell's configuration inlined as JSON (§8.3).</summary>
    public static string Source(ShellManifest manifest, string formFactor, WebOrigin origin)
    {
        var config = JsonSerializer.Serialize(new Dictionary<string, object>(StringComparer.Ordinal)
        {
            ["version"] = ContractVersion,
            ["platform"] = manifest.Platform,
            ["formFactor"] = formFactor,
            ["origin"] = origin.ToString(),
            ["methods"] = manifest.Methods,
            ["events"] = manifest.Events,
            ["capabilities"] = manifest.Capabilities,
        });
        return GeneratedShell.BridgeScript.Replace(ConfigMarker, config, StringComparison.Ordinal);
    }

    /// <summary><c>window.__geregeShellResolve(id, ok, value)</c>; <paramref name="valueJson"/> is already JSON.</summary>
    public static string ResolveCall(string id, bool ok, string valueJson) =>
        "window.__geregeShellResolve(" + JsonSerializer.Serialize(id) + "," + (ok ? "true" : "false") + "," + valueJson + ");";

    public static string Reject(string id, string message) => ResolveCall(id, ok: false, JsonSerializer.Serialize(message));
}
