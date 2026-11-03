using NexusDesktop.Presentation.ViewModels;
using NexusDesktop.Presentation.ViewModels.Pages;
using Microsoft.Extensions.DependencyInjection;

namespace NexusDesktop.Presentation;

public static class DependencyInjection
{
    public static IServiceCollection AddPresentation(this IServiceCollection services)
    {
        services.AddSingleton<ShellViewModel>();

        services.AddTransient<LoginViewModel>();

        return services;
    }
}
