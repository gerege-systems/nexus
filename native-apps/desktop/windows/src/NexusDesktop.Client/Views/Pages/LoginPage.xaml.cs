using System.ComponentModel;
using NexusDesktop.Application.Configuration;
using NexusDesktop.Presentation.ViewModels.Pages;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using Microsoft.UI.Xaml.Shapes;
using Microsoft.UI.Xaml.Media.Imaging;
using Microsoft.UI.Xaml.Navigation;
using Windows.Foundation;
using Windows.Storage.Streams;
using Windows.System;

namespace NexusDesktop.Client.Views.Pages;

public sealed partial class LoginPage : Page
{
    public LoginViewModel ViewModel { get; }

    public LoginPage()
    {
        ViewModel = App.Services.GetRequiredService<LoginViewModel>();
        InitializeComponent();

        ViewModel.PropertyChanged += OnViewModelPropertyChanged;
        Unloaded += (_, _) => ViewModel.PropertyChanged -= OnViewModelPropertyChanged;

        // Initial paint in case the VM already has bytes (e.g. after re-navigation).
        _ = SyncQrImageAsync();

        // The widget's head names the host the sign-in goes to, as the web's does.
        var baseUrl = App.Services.GetRequiredService<IOptions<NexusDesktopOptions>>().Value.Backend.BaseUrl;
        HostText.Text = Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) ? uri.Host : string.Empty;

        DrawSky();

        // The light that sweeps the QR — still under the system's «Animation effects» off.
        Loaded += (_, _) =>
        {
            if (new global::Windows.UI.ViewManagement.UISettings().AnimationsEnabled)
            {
                ScanSweep.Begin();
            }
        };
    }

    protected override void OnNavigatedTo(NavigationEventArgs e)
    {
        base.OnNavigatedTo(e);
        ViewModel.OnEnteredPage();
    }

    private async void OnViewModelPropertyChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (e.PropertyName == nameof(LoginViewModel.QrPng))
        {
            await SyncQrImageAsync();
        }
    }

    private async Task SyncQrImageAsync()
    {
        var bytes = ViewModel.QrPng;
        if (bytes is null || bytes.Length == 0)
        {
            QrImage.Source = null;
            return;
        }
        try
        {
            var bitmap = new BitmapImage();
            using var stream = new InMemoryRandomAccessStream();
            using (var writer = new DataWriter(stream))
            {
                writer.WriteBytes(bytes);
                await writer.StoreAsync();
                await writer.FlushAsync();
                writer.DetachStream();
            }
            stream.Seek(0);
            await bitmap.SetSourceAsync(stream);
            QrImage.Source = bitmap;
        }
        catch
        {
            QrImage.Source = null;
        }
    }

    /// A click on the dim around the dialog closes it, as on the web.
    private void OnScrimTapped(object sender, TappedRoutedEventArgs e)
    {
        if (ReferenceEquals(e.OriginalSource, Scrim))
        {
            ViewModel.CloseWidgetCommand.Execute(null);
        }
    }

    private void OnEscape(KeyboardAccelerator sender, KeyboardAcceleratorInvokedEventArgs args)
    {
        if (ViewModel.IsWidgetOpen)
        {
            ViewModel.CloseWidgetCommand.Execute(null);
            args.Handled = true;
        }
    }

    private void OnNationalIdKeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Enter && ViewModel.InitiateCommand.CanExecute(null))
        {
            ViewModel.InitiateCommand.Execute(null);
            e.Handled = true;
        }
    }

    /// The brand panel's night sky, in the design's 634×900 space (the Viewbox
    /// fills the panel): stars, the horizon grid, three tilted orbits with a node each.
    private void DrawSky()
    {
        var white = new SolidColorBrush(Microsoft.UI.Colors.White);
        for (var i = 0; i < Stars.Length; i += 4)
        {
            var r = Stars[i + 2];
            var star = new Ellipse { Width = r * 2, Height = r * 2, Fill = white, Opacity = Stars[i + 3] };
            Canvas.SetLeft(star, Stars[i] - r);
            Canvas.SetTop(star, Stars[i + 1] - r);
            Sky.Children.Add(star);
        }

        var blue = Windows.UI.Color.FromArgb(255, 0x5F, 0x7B, 0xFF);
        var floor = new LinearGradientBrush { StartPoint = new Point(0, 640), EndPoint = new Point(0, 900), MappingMode = BrushMappingMode.Absolute };
        floor.GradientStops.Add(new GradientStop { Color = Windows.UI.Color.FromArgb(0, blue.R, blue.G, blue.B), Offset = 0 });
        floor.GradientStops.Add(new GradientStop { Color = Windows.UI.Color.FromArgb(115, blue.R, blue.G, blue.B), Offset = 1 });
        for (var i = 0; i <= 28; i++)
        {
            Sky.Children.Add(new Line { X1 = 233 + 6 * i, Y1 = 640, X2 = -663 + 70 * i, Y2 = 900, Stroke = floor, StrokeThickness = 1 });
        }
        foreach (var y in new[] { 640, 648.1, 659, 673.8, 693.7, 720.6, 757, 806, 872.2 })
        {
            Sky.Children.Add(new Line { X1 = 0, Y1 = y, X2 = 634, Y2 = y, Stroke = floor, StrokeThickness = 1 });
        }
        Sky.Children.Add(new Line { X1 = 0, Y1 = 640, X2 = 634, Y2 = 640, StrokeThickness = 1,
            Stroke = new SolidColorBrush(Windows.UI.Color.FromArgb(128, 0x7D, 0x93, 0xFF)) });

        foreach (var (rx, ry, o) in new[] { (150.0, 57.0, 0.55), (215.0, 81.7, 0.38), (290.0, 110.2, 0.24) })
        {
            var orbit = new Ellipse
            {
                Width = rx * 2, Height = ry * 2, StrokeThickness = 1, Opacity = o,
                Stroke = new SolidColorBrush(blue),
                RenderTransformOrigin = new Point(0.5, 0.5),
                RenderTransform = new RotateTransform { Angle = -14 },
            };
            Canvas.SetLeft(orbit, 317 - rx);
            Canvas.SetTop(orbit, 380 - ry);
            Sky.Children.Add(orbit);
        }
        var node = Windows.UI.Color.FromArgb(255, 0x9F, 0xB0, 0xFF);
        foreach (var (x, y) in new[] { (449.9, 376.2), (114.2, 401.8), (199.4, 507.7) })
        {
            var dot = new Ellipse { Width = 7, Height = 7, Fill = new SolidColorBrush(node) };
            Canvas.SetLeft(dot, x - 3.5);
            Canvas.SetTop(dot, y - 3.5);
            var ring = new Ellipse { Width = 18, Height = 18, StrokeThickness = 1, Opacity = 0.35, Stroke = new SolidColorBrush(node) };
            Canvas.SetLeft(ring, x - 9);
            Canvas.SetTop(ring, y - 9);
            Sky.Children.Add(dot);
            Sky.Children.Add(ring);
        }
    }

    /// x, y, radius, opacity — the design's stars.
    private static readonly double[] Stars =
    [
        150.9, 352.7, 1.0, 0.75, 300.5, 376.4, 0.6, 0.75, 297.5, 356.9, 0.8, 0.80, 298.1, 542.0, 1.3, 0.44, 545.9, 150.3, 0.8, 0.72,
        331.7, 480.3, 0.6, 0.30, 607.1, 27.7, 0.6, 0.69, 170.8, 385.4, 1.3, 0.63, 584.0, 255.9, 1.3, 0.78, 85.1, 236.9, 0.6, 0.28,
        137.6, 625.6, 1.3, 0.67, 542.2, 272.9, 1.3, 0.54, 338.6, 264.1, 0.8, 0.74, 432.4, 602.0, 1.0, 0.79, 425.6, 105.7, 1.0, 0.78,
        573.6, 368.8, 0.8, 0.58, 626.4, 173.1, 0.6, 0.24, 541.4, 641.4, 0.6, 0.41, 42.2, 581.3, 0.6, 0.38, 487.4, 565.6, 0.6, 0.56,
        482.9, 244.8, 1.0, 0.53, 584.5, 180.8, 0.8, 0.80, 196.3, 49.9, 0.6, 0.77, 615.9, 189.0, 1.0, 0.29, 26.9, 562.3, 1.0, 0.42,
        87.7, 558.4, 1.3, 0.48, 329.7, 417.2, 0.6, 0.57, 596.4, 328.6, 1.3, 0.58, 453.7, 606.8, 1.3, 0.79, 330.4, 355.4, 0.6, 0.67,
        626.0, 204.0, 1.3, 0.57, 400.8, 38.9, 1.0, 0.48, 430.7, 228.5, 1.0, 0.64, 14.1, 39.3, 0.6, 0.78, 159.2, 295.7, 1.0, 0.31,
        117.4, 491.3, 1.0, 0.38, 239.1, 500.4, 0.6, 0.78, 433.5, 85.2, 0.8, 0.59, 170.8, 212.4, 1.3, 0.59, 61.5, 389.3, 1.0, 0.60,
        142.3, 524.7, 0.8, 0.25, 470.5, 141.3, 1.3, 0.36, 499.0, 22.0, 0.8, 0.39, 530.2, 372.5, 1.0, 0.40, 524.9, 55.4, 1.0, 0.55,
        267.1, 335.9, 1.0, 0.48, 402.1, 188.2, 1.3, 0.22, 262.0, 129.3, 1.3, 0.77, 557.9, 639.5, 1.3, 0.54, 625.0, 464.8, 0.6, 0.65,
        530.5, 429.6, 1.0, 0.53, 564.1, 558.3, 1.0, 0.27, 155.0, 22.8, 0.8, 0.74, 570.4, 373.9, 0.6, 0.49, 76.6, 326.1, 0.8, 0.60,
        332.8, 268.1, 0.6, 0.40, 160.1, 558.4, 1.3, 0.69, 38.9, 143.1, 0.6, 0.52, 517.9, 111.0, 1.0, 0.75, 511.0, 533.6, 0.6, 0.49,
        361.9, 259.4, 1.0, 0.35, 391.9, 336.7, 0.6, 0.48, 492.3, 1.2, 0.6, 0.67, 29.3, 32.3, 1.3, 0.78, 541.7, 55.8, 1.3, 0.39,
        199.4, 227.6, 1.3, 0.55, 228.8, 123.8, 1.0, 0.46, 80.9, 2.3, 1.3, 0.68, 359.3, 27.8, 1.3, 0.56, 496.2, 246.4, 0.6, 0.57,
        273.6, 241.3, 1.3, 0.66, 199.7, 615.8, 1.3, 0.48, 155.4, 347.2, 0.6, 0.68, 142.3, 84.5, 0.6, 0.76, 237.3, 581.8, 1.0, 0.27,
        437.8, 608.5, 1.3, 0.60, 465.2, 365.4, 0.6, 0.69, 454.3, 306.9, 0.8, 0.66, 28.1, 59.5, 0.6, 0.60, 238.2, 531.0, 1.0, 0.70,
        76.9, 546.9, 1.3, 0.70, 603.8, 375.2, 0.6, 0.22, 486.5, 331.3, 0.8, 0.26, 474.8, 605.6, 0.6, 0.53, 551.2, 116.9, 0.6, 0.35,
        114.0, 162.0, 1.3, 0.35, 380.1, 608.3, 1.3, 0.78, 238.0, 152.5, 1.3, 0.71, 613.1, 269.1, 1.3, 0.29, 254.3, 575.1, 0.8, 0.26,
    ];
}
