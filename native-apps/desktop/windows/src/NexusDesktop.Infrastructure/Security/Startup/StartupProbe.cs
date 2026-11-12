using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Security.Cryptography;
using NexusDesktop.Application.Abstractions;
using Microsoft.Extensions.Logging;

namespace NexusDesktop.Infrastructure.Security.Startup;

/// What the client notes about itself once, at launch: the SHA-256 and size of
/// its executable and whether a debugger is attached.
///
/// It observes and reports, nothing more. It does not stop the app, does not
/// prevent a debugger from attaching, checks nothing after launch, and the hash
/// is not compared with anything: it is written to the local event file
/// (IAuditLog) and the application log.
/// This was called "RASP" until 2026-11-12; it never protected the runtime.
public interface IStartupProbe
{
    StartupSnapshot Snapshot();
}

public sealed record StartupSnapshot(
    bool DebuggerAttached,
    bool RemoteDebuggerAttached,
    string ExecutableSha256Hex,
    string ExecutablePath,
    long ExecutableSizeBytes);

[SupportedOSPlatform("windows")]
public sealed class StartupProbe : IStartupProbe
{
    private readonly ILogger<StartupProbe> _logger;
    private readonly Lazy<StartupSnapshot> _snapshot;

    public StartupProbe(ILogger<StartupProbe> logger)
    {
        _logger = logger;
        _snapshot = new Lazy<StartupSnapshot>(Probe, isThreadSafe: true);
    }

    public StartupSnapshot Snapshot() => _snapshot.Value;

    private StartupSnapshot Probe()
    {
        var managedDbg = Debugger.IsAttached;
        var remoteDbg = IsRemoteDebuggerAttached();
        var exePath = Process.GetCurrentProcess().MainModule?.FileName ?? string.Empty;
        var (hash, size) = ComputeExecutableHash(exePath);

        if (managedDbg || remoteDbg)
        {
            _logger.LogWarning(
                "Startup probe: debugger attached (managed={Managed}, remote={Remote}); recorded, the app goes on.",
                managedDbg, remoteDbg);
        }
        _logger.LogInformation(
            "Startup probe: exe sha256={Hash} size={Size} path={Path}",
            hash, size, exePath);

        return new StartupSnapshot(managedDbg, remoteDbg, hash, exePath, size);
    }

    [DllImport("kernel32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CheckRemoteDebuggerPresent(IntPtr hProcess, [MarshalAs(UnmanagedType.Bool)] ref bool isDebuggerPresent);

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetCurrentProcess();

    private static bool IsRemoteDebuggerAttached()
    {
        try
        {
            bool present = false;
            return CheckRemoteDebuggerPresent(GetCurrentProcess(), ref present) && present;
        }
        catch
        {
            return false;
        }
    }

    private static (string Hash, long Size) ComputeExecutableHash(string path)
    {
        if (string.IsNullOrEmpty(path) || !File.Exists(path))
        {
            return (string.Empty, 0);
        }
        try
        {
            using var fs = File.OpenRead(path);
            var size = fs.Length;
            using var sha = SHA256.Create();
            var hash = sha.ComputeHash(fs);
            return (Convert.ToHexString(hash).ToLowerInvariant(), size);
        }
        catch
        {
            return (string.Empty, 0);
        }
    }
}
