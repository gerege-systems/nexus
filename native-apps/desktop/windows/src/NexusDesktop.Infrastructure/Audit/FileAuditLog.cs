using System.Globalization;
using System.Text;
using System.Text.Json;
using NexusDesktop.Application.Abstractions;
using Microsoft.Extensions.Logging;

namespace NexusDesktop.Infrastructure.Audit;

/// JSON-lines event file under %LOCALAPPDATA%/NexusGeregeDesktop/audit/, one
/// file per day (audit-yyyyMMdd.log).
///
/// It is a plain file in the user's own profile: lines are appended, but the
/// same user (or anything running as them) can edit or delete it. It is not
/// signed, not hash-chained and not sent to a server, so it is not
/// tamper-evident and proves nothing on its own. Nothing prunes old files.
public sealed class FileAuditLog : IAuditLog
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = false,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly ILogger<FileAuditLog> _logger;
    private readonly object _gate = new();
    public string LogDirectory { get; }

    public FileAuditLog(ILogger<FileAuditLog> logger)
    {
        _logger = logger;
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        LogDirectory = Path.Combine(local, "NexusGeregeDesktop", "audit");
        Directory.CreateDirectory(LogDirectory);
    }

    public void Write(AuditEvent ev)
    {
        try
        {
            var payload = new
            {
                at = ev.At.ToString("O", CultureInfo.InvariantCulture),
                kind = ev.Kind,
                actor = ev.Actor,
                details = ev.Details,
                pid = Environment.ProcessId,
                machine = Environment.MachineName,
            };
            var line = JsonSerializer.Serialize(payload, JsonOptions);
            var path = Path.Combine(LogDirectory, $"audit-{ev.At:yyyyMMdd}.log");
            lock (_gate)
            {
                File.AppendAllText(path, line + "\n", Encoding.UTF8);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Audit write failed for {Kind}", ev.Kind);
        }
    }
}
