import XCTest
@testable import GeregeShellKit

final class WorkAreaPolicyTests: XCTestCase {
    private let policy = WorkAreaPolicy(baseURL: URL(string: "https://nexus.gerege.net")!,
                                        authOrigins: ["https://ca.gerege.mn"])!

    private func decide(_ url: String, _ kind: NavigationKind = .mainFrame) -> NavigationDecision {
        policy.decide(URL(string: url)!, kind: kind)
    }

    func testOwnOriginStaysInside() {
        XCTAssertEqual(decide("https://nexus.gerege.net/apps?x=1"), .allow)
        XCTAssertEqual(decide("https://NEXUS.gerege.net:443/"), .allow)
    }

    func testNamedAuthOriginStaysInside() {
        XCTAssertEqual(decide("https://ca.gerege.mn/approve"), .allow)
    }

    func testSchemeHostAndPortAreAllCompared() {
        XCTAssertEqual(decide("http://nexus.gerege.net/"), .openExternally)
        XCTAssertEqual(decide("https://nexus.gerege.net:8443/"), .openExternally)
        XCTAssertEqual(decide("https://evil-nexus.gerege.net/"), .openExternally)
        XCTAssertEqual(decide("https://nexus.gerege.net.evil.example/"), .openExternally)
    }

    func testForeignWebAndContactSchemesGoToTheSystem() {
        XCTAssertEqual(decide("https://example.com/"), .openExternally)
        XCTAssertEqual(decide("mailto:someone@example.com"), .openExternally)
        XCTAssertEqual(decide("tel:+97611111111"), .openExternally)
    }

    func testEveryOtherSchemeIsDropped() {
        for url in ["file:///etc/passwd", "javascript:alert(1)", "gerege-nexus://auth", "intent://x#Intent;end",
                    "data:text/html,hi", "about:blank", "ms-settings:", "https:///nohost"] {
            XCTAssertEqual(decide(url), .drop, url)
        }
    }

    func testNewWindowNeverOpensASecondWebView() {
        XCTAssertEqual(decide("https://nexus.gerege.net/report", .newWindow), .openExternally)
        XCTAssertEqual(decide("file:///tmp/x", .newWindow), .drop)
    }

    func testSubframesLoadWebContentButLaunchNothing() {
        XCTAssertEqual(decide("https://maps.example.com/embed", .subFrame), .allow)
        XCTAssertEqual(decide("about:blank", .subFrame), .allow)
        XCTAssertEqual(decide("http://tracker.example.com/", .subFrame), .drop)
        XCTAssertEqual(decide("mailto:a@b.c", .subFrame), .drop)
        XCTAssertEqual(decide("javascript:alert(1)", .subFrame), .drop)
    }

    func testPlainHttpIsOnlyTrustedOnLoopback() {
        XCTAssertNotNil(WorkAreaPolicy(baseURL: URL(string: "http://localhost:3000")!))
        XCTAssertNotNil(WorkAreaPolicy(baseURL: URL(string: "http://nexus.localhost:3000")!))
        XCTAssertNil(WorkAreaPolicy(baseURL: URL(string: "http://localhost.example.com")!))
        XCTAssertNil(WorkAreaPolicy(baseURL: URL(string: "http://192.168.1.10:3000")!))
        XCTAssertNil(WorkAreaPolicy(baseURL: URL(string: "gerege-nexus://auth")!))
        let local = WorkAreaPolicy(baseURL: URL(string: "http://localhost:3000")!, authOrigins: [])!
        XCTAssertEqual(local.decide(URL(string: "http://localhost:3000/apps")!, kind: .mainFrame), .allow)
        XCTAssertEqual(local.decide(URL(string: "http://localhost:3001/")!, kind: .mainFrame), .openExternally)
    }

    func testUntrustworthyAuthOriginsAreIgnored() {
        let p = WorkAreaPolicy(baseURL: URL(string: "https://nexus.gerege.net")!,
                               authOrigins: ["http://idp.example.com", "not a url"])!
        XCTAssertEqual(p.allowedOrigins, [p.ownOrigin])
    }

    func testBridgeAcceptsOnlyTheOwnOriginInTheMainFrame() {
        let own = WebOrigin(string: "https://nexus.gerege.net")
        XCTAssertTrue(policy.acceptsBridgeMessage(isMainFrame: true, origin: own))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: false, origin: own))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: true, origin: WebOrigin(string: "https://ca.gerege.mn")))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: true, origin: nil))
    }

    func testFileChooserOpensOnlyOnTheOwnOrigin() {
        XCTAssertTrue(policy.acceptsFileChooser(pageOrigin: WebOrigin(string: "https://nexus.gerege.net/signing")))
        XCTAssertFalse(policy.acceptsFileChooser(pageOrigin: WebOrigin(string: "https://ca.gerege.mn/approve")))
        XCTAssertFalse(policy.acceptsFileChooser(pageOrigin: WebOrigin(string: "https://nexus.gerege.net:8443/")))
        XCTAssertFalse(policy.acceptsFileChooser(pageOrigin: WebOrigin(string: "about:blank")))
        XCTAssertFalse(policy.acceptsFileChooser(pageOrigin: nil))
    }

    func testOriginFromWebKitParts() {
        XCTAssertEqual(WebOrigin(scheme: "https", host: "nexus.gerege.net", port: 0),
                       WebOrigin(string: "https://nexus.gerege.net"))
        XCTAssertEqual(WebOrigin(scheme: "http", host: "localhost", port: 3000)?.description, "http://localhost:3000")
        XCTAssertNil(WebOrigin(scheme: "file", host: "", port: 0))
    }

    func testOriginSerializationMatchesLocationOrigin() {
        XCTAssertEqual(WebOrigin(string: "https://a.b:443/x")?.description, "https://a.b")
        XCTAssertEqual(WebOrigin(string: "http://localhost:3000/")?.description, "http://localhost:3000")
    }
}

final class ShellRequestTests: XCTestCase {
    func testAcceptsTheBridgeEnvelope() {
        let r = ShellRequest.parse(["id": "gs1_abc", "method": "external.open", "params": ["url": "https://x.y"]])
        XCTAssertEqual(r?.id, "gs1_abc")
        XCTAssertEqual(r?.method, "external.open")
        XCTAssertEqual(r?.params["url"] as? String, "https://x.y")
        XCTAssertNotNil(ShellRequest.parse(["id": "a", "method": "menu.changed"]))
        XCTAssertNotNil(ShellRequest.parse(["id": "a", "method": "menu.changed", "params": NSNull()]))
    }

    func testRejectsAnythingElse() {
        XCTAssertNil(ShellRequest.parse("{\"id\":\"a\"}"))
        XCTAssertNil(ShellRequest.parse(["method": "menu.changed"]))
        XCTAssertNil(ShellRequest.parse(["id": "a", "method": 5]))
        XCTAssertNil(ShellRequest.parse(["id": "a\");alert(1);//", "method": "menu.changed"]))
        XCTAssertNil(ShellRequest.parse(["id": String(repeating: "a", count: 129), "method": "menu.changed"]))
        XCTAssertNil(ShellRequest.parse(["id": "a", "method": "menu changed"]))
        XCTAssertNil(ShellRequest.parse(["id": "a", "method": "menu.changed", "params": ["x"]]))
    }
}

final class ShellScriptTests: XCTestCase {
    func testConfigIsInlinedAsJSON() throws {
        let origin = try XCTUnwrap(WebOrigin(string: "https://nexus.gerege.net"))
        let source = ShellScript.source(manifest: .macOS, formFactor: "desktop", origin: origin)
        XCTAssertFalse(source.contains(ShellScript.configMarker))
        XCTAssertTrue(source.contains("\"platform\":\"macos\""))
        XCTAssertTrue(source.contains("\"origin\":\"https:\\/\\/nexus.gerege.net\"")
                      || source.contains("\"origin\":\"https://nexus.gerege.net\""))
        XCTAssertTrue(source.contains("__geregeShellResolve"))
    }

    func testResolveCallEncodesEveryArgument() {
        let js = ShellScript.resolveCall(id: "gs1_a", ok: false, value: "bad \"quote\" </script>\n")
        XCTAssertTrue(js.hasPrefix("window.__geregeShellResolve(\"gs1_a\",false,\""))
        XCTAssertFalse(js.contains("\"quote\" "))
        XCTAssertEqual(ShellScript.resolveCall(id: "x", ok: true, value: NSNull()),
                       "window.__geregeShellResolve(\"x\",true,null);")
    }

    func testUnencodableValueBecomesARejection() {
        XCTAssertEqual(ShellScript.resolveCall(id: "x", ok: true, value: Date()),
                       "window.__geregeShellResolve(\"x\",false,\"Shell reply could not be encoded\");")
    }

    func testManifestsAdvertiseOnlyHandledMethods() {
        XCTAssertFalse(ShellManifest.iOS.handles("print.system"))
        XCTAssertFalse(ShellManifest.iOS.handles("shell.openPane"))
        XCTAssertFalse(ShellManifest.iOS.handles("camera.scan"))
        XCTAssertFalse(ShellManifest.macOS.handles("shell.openPane"))
        XCTAssertFalse(ShellManifest.macOS.handles("print.system"))
    }

    func testPinSetIsTheSharedOne() {
        XCTAssertEqual(GeneratedShell.tlsPins.count, 3)
    }
}

final class AuthCallbackTests: XCTestCase {
    private func parse(_ s: String) -> AuthCallback? { AuthCallback.parse(URL(string: s)!) }

    func testAcceptsTheReturnLink() {
        XCTAssertEqual(parse("gerege-nexus://auth"), AuthCallback(sessionID: nil))
        XCTAssertEqual(parse("gerege-nexus://auth/"), AuthCallback(sessionID: nil))
        XCTAssertEqual(parse("gerege-nexus://auth?sessionId=3f2a-9_B"), AuthCallback(sessionID: "3f2a-9_B"))
        XCTAssertEqual(parse("GEREGE-NEXUS://AUTH?session_id=abc"), AuthCallback(sessionID: "abc"))
    }

    func testRejectsEverythingElse() {
        for s in ["gerege://auth", "gerege-nexus://login", "gerege-nexus://auth/x",
                  "gerege-nexus://user@auth", "gerege-nexus://auth:1", "gerege-nexus://auth#f",
                  "gerege-nexus://auth?sessionId=", "gerege-nexus://auth?sessionId=a%20b",
                  "gerege-nexus://auth?next=https://evil", "gerege-nexus://auth?sessionId=a&sessionId=b",
                  "gerege-nexus://auth?sessionId=a&session_id=b", "https://auth?sessionId=a"] {
            XCTAssertNil(parse(s), s)
        }
    }

    func testAcceptsTheUniversalLinkReturnOnItsOwnHostOnly() {
        let hosts = ["nexus.gerege.net"]
        func web(_ s: String) -> AuthCallback? { AuthCallback.parse(URL(string: s)!, webHosts: hosts) }
        XCTAssertEqual(web("https://nexus.gerege.net/auth/eid/callback"), AuthCallback(sessionID: nil))
        XCTAssertEqual(web("https://NEXUS.gerege.net/auth/eid/callback?state=x&sessionId=y"), AuthCallback(sessionID: nil))
        for s in ["https://evil.mn/auth/eid/callback", "https://nexus.gerege.net/auth/eid/callbackx",
                  "https://nexus.gerege.net/apps", "http://nexus.gerege.net/auth/eid/callback",
                  "https://u@nexus.gerege.net/auth/eid/callback", "https://nexus.gerege.net:444/auth/eid/callback"] {
            XCTAssertNil(web(s), s)
        }
    }
}

final class WorkAreaLinkTests: XCTestCase {
    private let hosts = ["e-property.mn", "mobile.e-property.mn"]
    private func path(_ s: String) -> String? { WorkAreaLink.path(URL(string: s)!, hosts: hosts) }

    func testKeepsPathAndQueryOfOwnHosts() {
        XCTAssertEqual(path("https://e-property.mn/units/?project=tuul-river&unit=B-0304"),
                       "/units/?project=tuul-river&unit=B-0304")
        XCTAssertEqual(path("https://MOBILE.e-property.mn/3d/"), "/3d/")
        XCTAssertEqual(path("https://e-property.mn"), "/")
        XCTAssertEqual(path("https://e-property.mn:443/units/#top"), "/units/")
        XCTAssertEqual(path("https://e-property.mn/units/%D0%90"), "/units/%D0%90")
    }

    func testRejectsEverythingElse() {
        for s in ["http://e-property.mn/units/", "https://evil.mn/units/", "https://e-property.mn.evil.mn/",
                  "https://user@e-property.mn/", "https://e-property.mn:8443/", "eproperty://units",
                  "https://e-property.mn//evil.mn/x", "https://e-property.mn/" + String(repeating: "a", count: 2100)] {
            XCTAssertNil(path(s), s)
        }
    }
}
