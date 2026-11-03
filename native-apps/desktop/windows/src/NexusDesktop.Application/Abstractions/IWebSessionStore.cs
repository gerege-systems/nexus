using NexusDesktop.Domain.Auth;

namespace NexusDesktop.Application.Abstractions;

public interface IWebSessionStore
{
    WebSession? Current { get; }

    event EventHandler<WebSession?>? Changed;

    ValueTask<WebSession?> LoadAsync(CancellationToken ct = default);

    ValueTask SaveAsync(WebSession session, CancellationToken ct = default);

    ValueTask ClearAsync(CancellationToken ct = default);
}
