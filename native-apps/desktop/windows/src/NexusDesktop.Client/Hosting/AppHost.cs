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
#if DEBUG
            EnvironmentName = Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
                ?? Environment.GetEnvironmentVariable("EIDMNG_ENVIRONMENT")
                ?? "Production",
#else
            // A Release build has one environment. Read from the process
            // environment, `DOTNET_ENVIRONMENT=Development` selected the
            // development overlay: a plain-http localhost server, pinning off.
            EnvironmentName = "Production",
#endif
        };

        var builder = Host.CreateApplicationBuilder(settings);

        builder.Configuration.SetBasePath(AppContext.BaseDirectory);

#if DEBUG
        builder.Configuration
            .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
            .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true, reloadOnChange: true)
            .AddEnvironmentVariables(prefix: "EIDMNG_");
#else
        // A Release build is configured by the one file it ships with, and by
        // nothing a launcher can set. The builder's defaults (every environment
        // variable, an appsettings.<environment>.json, user secrets) are dropped,
        // and no `EIDMNG_` overrides are added: either could point the sign-in
        // and the work area at another server, or switch certificate pinning off.
        builder.Configuration.Sources.Clear();
        builder.Configuration.AddJsonFile("appsettings.json", optional: false, reloadOnChange: true);
#endif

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
