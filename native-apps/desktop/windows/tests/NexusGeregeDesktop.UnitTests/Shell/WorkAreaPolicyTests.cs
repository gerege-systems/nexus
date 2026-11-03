using NexusGeregeDesktop.Presentation.Shell;

namespace NexusGeregeDesktop.UnitTests.Shell;

/// Same cases as GeregeShellKitTests.swift and WorkAreaPolicyTest.kt: three
/// clients, one rule set.
public class WorkAreaPolicyTests
{
    private readonly WorkAreaPolicy _policy =
        WorkAreaPolicy.Create("https://nexus.gerege.net", new[] { "https://ca.gerege.mn" })!;

    [Theory]
    [InlineData("https://nexus.gerege.net/apps?x=1")]
    [InlineData("https://NEXUS.gerege.net:443/")]
    [InlineData("https://ca.gerege.mn/approve")]
    public void AllowedOrigins_StayInside(string url) =>
        _policy.Decide(url, NavigationKind.MainFrame).Should().Be(NavigationDecision.Allow);

    [Theory]
    [InlineData("http://nexus.gerege.net/")]
    [InlineData("https://nexus.gerege.net:8443/")]
    [InlineData("https://nexus.gerege.net.evil.example/")]
    [InlineData("https://example.com/")]
    [InlineData("mailto:someone@example.com")]
    [InlineData("tel:+97611111111")]
    public void ForeignWebAndContactUrls_GoToTheSystem(string url) =>
        _policy.Decide(url, NavigationKind.MainFrame).Should().Be(NavigationDecision.OpenExternally);

    [Theory]
    [InlineData("file:///C:/Windows/win.ini")]
    [InlineData("javascript:alert(1)")]
    [InlineData("gerege-nexus://auth")]
    [InlineData("ms-settings:privacy")]
    [InlineData("data:text/html,hi")]
    [InlineData("about:blank")]
    [InlineData("not a url")]
    public void EveryOtherScheme_IsDropped(string url) =>
        _policy.Decide(url, NavigationKind.MainFrame).Should().Be(NavigationDecision.Drop);

    [Fact]
    public void NewWindow_NeverOpensASecondWebView()
    {
        _policy.Decide("https://nexus.gerege.net/report", NavigationKind.NewWindow).Should().Be(NavigationDecision.OpenExternally);
        _policy.Decide("file:///C:/x", NavigationKind.NewWindow).Should().Be(NavigationDecision.Drop);
    }

    [Fact]
    public void Subframes_LoadWebContentButLaunchNothing()
    {
        _policy.Decide("https://maps.example.com/embed", NavigationKind.SubFrame).Should().Be(NavigationDecision.Allow);
        _policy.Decide("about:blank", NavigationKind.SubFrame).Should().Be(NavigationDecision.Allow);
        _policy.Decide("http://tracker.example.com/", NavigationKind.SubFrame).Should().Be(NavigationDecision.Drop);
        _policy.Decide("mailto:a@b.c", NavigationKind.SubFrame).Should().Be(NavigationDecision.Drop);
    }

    [Fact]
    public void PlainHttp_IsOnlyTrustedOnLoopback()
    {
        WorkAreaPolicy.Create("http://localhost:3000").Should().NotBeNull();
        WorkAreaPolicy.Create("http://nexus.localhost:3000").Should().NotBeNull();
        WorkAreaPolicy.Create("http://localhost.example.com").Should().BeNull();
        WorkAreaPolicy.Create("http://192.168.1.10:3000").Should().BeNull();
        WorkAreaPolicy.Create("gerege-nexus://auth").Should().BeNull();
        var local = WorkAreaPolicy.Create("http://localhost:3000", Array.Empty<string>())!;
        local.Decide("http://localhost:3000/apps", NavigationKind.MainFrame).Should().Be(NavigationDecision.Allow);
        local.Decide("http://localhost:3001/", NavigationKind.MainFrame).Should().Be(NavigationDecision.OpenExternally);
        local.OwnOrigin.ToString().Should().Be("http://localhost:3000");
    }

    [Fact]
    public void Bridge_AcceptsOnlyTheOwnOrigin()
    {
        _policy.AcceptsBridgeMessage("https://nexus.gerege.net/apps").Should().BeTrue();
        _policy.AcceptsBridgeMessage("https://ca.gerege.mn/").Should().BeFalse();
        _policy.AcceptsBridgeMessage("http://nexus.gerege.net/").Should().BeFalse();
        _policy.AcceptsBridgeMessage(null).Should().BeFalse();
    }

    [Fact]
    public void Request_AcceptsTheBridgeEnvelope()
    {
        var request = ShellRequest.Parse("{\"id\":\"gs1_abc\",\"method\":\"external.open\",\"params\":{\"url\":\"https://x.y\"}}");
        request.Should().NotBeNull();
        request!.Method.Should().Be("external.open");
        request.GetString("url").Should().Be("https://x.y");
        ShellRequest.Parse("{\"id\":\"a\",\"method\":\"menu.changed\"}")!.GetString("url").Should().BeNull();
    }

    [Theory]
    [InlineData("\"just a string\"")]
    [InlineData("{\"method\":\"menu.changed\"}")]
    [InlineData("{\"id\":\"a\\\");alert(1);//\",\"method\":\"menu.changed\"}")]
    [InlineData("{\"id\":\"a\",\"method\":\"menu changed\"}")]
    [InlineData("{\"id\":\"a\",\"method\":\"menu.changed\",\"params\":[1]}")]
    [InlineData("{not json")]
    public void Request_RejectsAnythingElse(string json) =>
        ShellRequest.Parse(json).Should().BeNull();

    [Fact]
    public void Replies_AreJsonEncoded()
    {
        ShellScript.Reject("x", "bad \"quote\"").Should().Be("window.__geregeShellResolve(\"x\",false,\"bad \\u0022quote\\u0022\");");
        var source = ShellScript.Source(ShellManifest.WindowsDesktop, "desktop", _policy.OwnOrigin);
        source.Should().NotContain("__GEREGE_SHELL_CONFIG__");
        source.Should().Contain("\"platform\":\"windows\"");
    }

    [Fact]
    public void PinSet_IsTheSharedOne() =>
        GeneratedShell.TlsPins.Should().HaveCount(3);
}
