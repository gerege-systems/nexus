namespace NexusDesktop.Application.Abstractions;

/// A local record of a few client events (app start, idle lock, a debugger
/// seen at launch). "Audit" names the purpose, not a guarantee: see the one
/// implementation, FileAuditLog, for what the file is and is not.
public interface IAuditLog
{
    void Write(AuditEvent ev);
}

public sealed record AuditEvent(
    DateTimeOffset At,
    string Kind,
    string? Actor,
    IReadOnlyDictionary<string, string?>? Details = null);

public static class AuditEvents
{
    public const string AppStarted = "app.started";
    public const string IdleLocked = "session.idle_locked";
    public const string DebuggerDetected = "startup.debugger";
}
