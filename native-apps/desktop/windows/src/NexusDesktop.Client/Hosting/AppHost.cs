using System.Reflection;
using NexusDesktop.Application;
using NexusDesktop.Application.Abstractions;
using NexusDesktop.Client.Navigation;
using NexusDesktop.Client.Services;
using NexusDesktop.Infrastructure;
using NexusDesktop.Presentation;
using NexusDesktop.Presentation.Navigation;
using NexusDesktop.Presentation.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serilog;

namespace NexusDesktop.Client.Hosting;

internal static class AppHost
{
    public static IHost Build(Microsoft.UI.Dispatching.DispatcherQueue uiQueue)
    {
        ArgumentNullException.ThrowIfNull(uiQueue);
        var settings = new HostApplicationBuilderSettings
        {
            ContentRootPath = AppContext.BaseDirectory,
            EnvironmentName = Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
                ?? Environment.GetEnvironmentVariable("EIDMNG_ENVIRONMENT")
                ?? "Production",
        };

        var builder = Host.CreateApplicationBuilder(settings);

        builder.Configuration.SetBasePath(AppContext.BaseDirectory);

        builder.Configuration
            .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
            .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true, reloadOnChange: true)
            .AddEnvironmentVariables(prefix: "EIDMNG_");

        builder.Services
            .AddSerilog((services, lc) => lc
                .ReadFrom.Configuration(builder.Configuration)
                .ReadFrom.Services(services)
                .Enrich.FromLogContext()
                .Enrich.WithEnvironmentName()
                .Enrich.WithMachineName()
                .Enrich.WithThreadId())
            .AddApplication(builder.Configuration)
            .AddInfrastructure(builder.Configuration)
            .AddPresentation();

        builder.Services.AddSingleton<ILocalizationService, LocalizationService>();
        builder.Services.AddSingleton<INavigationService, NavigationService>();
        builder.Services.AddSingleton<IUiDispatcher>(new UiDispatcher(uiQueue));

        return builder.Build();
    }

    public static string AssemblyVersion =>
        Assembly.GetEntryAssembly()?.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
        ?? "0.0.0-dev";
}
