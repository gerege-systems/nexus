using NexusDesktop.Application.Abstractions;
using NexusDesktop.Client.Hosting;
using NexusDesktop.Infrastructure.Security.Startup;
using NexusDesktop.Presentation.Navigation;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Serilog;

namespace NexusDesktop.Client;

public partial class App : Microsoft.UI.Xaml.Application
{
    private readonly IHost _host;

    public static IServiceProvider Services => ((App)Current)._host.Services;

    public static Microsoft.UI.Xaml.Window Window { get; private set; } = null!;

    public static Microsoft.UI.Dispatching.DispatcherQueue DispatcherQueue { get; private set; } = null!;

    public App()
    {
        BootstrapTrace("App() ctor entered");
        try
        {
            DispatcherQueue = Microsoft.UI.Dispatching.DispatcherQueue.GetForCurrentThread()
                ?? throw new InvalidOperationException("DispatcherQueue not available in App() ctor.");

            _host = AppHost.Build(DispatcherQueue);
            BootstrapTrace("AppHost.Build() OK");
            InitializeComponent();
            BootstrapTrace("InitializeComponent() OK");

            UnhandledException += OnUnhandledException;
            AppDomain.CurrentDomain.UnhandledException += OnDomainUnhandledException;
            TaskScheduler.UnobservedTaskException += OnUnobservedTaskException;
            BootstrapTrace("App() ctor done");
        }
        catch (Exception ex)
        {
            BootstrapTrace($"App() ctor FAILED: {ex.GetType().FullName}: {ex.Message}\n{ex}");
            throw;
        }
    }

    protected override void OnLaunched(Microsoft.UI.Xaml.LaunchActivatedEventArgs args)
    {
        var logger = Services.GetRequiredService<ILogger<App>>();
        logger.LogInformation("NexusDesktop.Client starting (version {Version})", AppHost.AssemblyVersion);

        Window = new MainWindow();
        Window.Activate();

        // Note the exe SHA-256 and the debugger state in the local event file.
        // A record only: nothing here stops the app or checks the hash.
        var audit = Services.GetRequiredService<IAuditLog>();
        var probe = Services.GetRequiredService<IStartupProbe>().Snapshot();
        audit.Write(new AuditEvent(
            DateTimeOffset.UtcNow,
            AuditEvents.AppStarted,
            Actor: null,
            Details: new Dictionary<string, string?>
            {
                ["version"] = AppHost.AssemblyVersion,
                ["exe_sha256"] = probe.ExecutableSha256Hex,
                ["exe_size"] = probe.ExecutableSizeBytes.ToString(System.Globalization.CultureInfo.InvariantCulture),
            }));
        if (probe.DebuggerAttached || probe.RemoteDebuggerAttached)
        {
            audit.Write(new AuditEvent(
                DateTimeOffset.UtcNow,
                AuditEvents.DebuggerDetected,
                Actor: null,
                Details: new Dictionary<string, string?>
                {
                    ["managed"] = probe.DebuggerAttached.ToString(),
                    ["remote"] = probe.RemoteDebuggerAttached.ToString(),
                }));
        }

        // Idle-lock: when triggered, clear session and bounce to /login.
        var idle = Services.GetRequiredService<IIdleLockService>();
        idle.Locked += (_, _) =>
        {
            audit.Write(new AuditEvent(DateTimeOffset.UtcNow, AuditEvents.IdleLocked, Actor: null));
            DispatcherQueue.TryEnqueue(() =>
            {
                Services.GetRequiredService<INavigationService>().NavigateTo(NavigationRoutes.Login);
            });
        };
        idle.Start();
    }

    private void OnUnhandledException(object sender, Microsoft.UI.Xaml.UnhandledExceptionEventArgs e)
    {
        Services.GetRequiredService<ILogger<App>>()
            .LogCritical(e.Exception, "Unhandled UI exception");
        Log.CloseAndFlush();
    }

    private static void OnDomainUnhandledException(object sender, System.UnhandledExceptionEventArgs e)
    {
        if (e.ExceptionObject is Exception ex)
        {
            Log.Logger.Fatal(ex, "Unhandled AppDomain exception");
        }
        Log.CloseAndFlush();
    }

    private static void OnUnobservedTaskException(object? sender, UnobservedTaskExceptionEventArgs e)
    {
        Log.Logger.Error(e.Exception, "Unobserved task exception");
        e.SetObserved();
    }

    private static void BootstrapTrace(string message)
    {
        try
        {
            var dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NexusGeregeDesktop", "logs"); // the install's data folder — kept across the rename
            Directory.CreateDirectory(dir);
            var path = Path.Combine(dir, "bootstrap.log");
            File.AppendAllText(path, $"{DateTimeOffset.UtcNow:O}  {message}\n");
        }
        catch
        {
            // Best-effort only.
        }
    }
}
