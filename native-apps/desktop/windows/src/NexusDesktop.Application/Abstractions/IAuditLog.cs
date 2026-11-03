namespace NexusDesktop.Application.Abstractions;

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
    public const string DebuggerDetected = "rasp.debugger";
}
