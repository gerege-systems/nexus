using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml.Markup;
using NexusDesktop.Presentation.Services;

namespace NexusDesktop.Client.Services;

/// A string from Resources.resw by its key, in XAML: Text="{services:Loc Key=Widget_SignIn}".
/// The keys carry no ".Text" suffix (the same names as the other clients' strings,
/// kept alike by hand), so x:Uid would find nothing; the language is pinned at
/// startup (LocalizationService), so a value read once stays right.
[MarkupExtensionReturnType(ReturnType = typeof(string))]
public sealed class Loc : MarkupExtension
{
    public string Key { get; set; } = string.Empty;

    protected override object ProvideValue() =>
        App.Services.GetRequiredService<ILocalizationService>().GetString(Key);
}
