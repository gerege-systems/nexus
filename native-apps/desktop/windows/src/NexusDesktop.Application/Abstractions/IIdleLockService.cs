namespace NexusDesktop.Application.Abstractions;

public interface IIdleLockService
{
    void Start();

    event EventHandler? Locked;
}
