namespace NexusDesktop.Presentation.Services;

public interface IUiDispatcher
{
    void Post(Action action);
}
