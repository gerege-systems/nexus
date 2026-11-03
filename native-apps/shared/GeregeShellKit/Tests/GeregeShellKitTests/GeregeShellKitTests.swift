import XCTest
@testable import GeregeShellKit

final class WorkAreaPolicyTests: XCTestCase {
    private let policy = WorkAreaPolicy(baseURL: URL(string: "https://desktop.nexus.gerege.net")!,
                                        authOrigins: ["https://ca.gerege.mn"])!

    private func decide(_ url: String, _ kind: NavigationKind = .mainFrame) -> NavigationDecision {
        policy.decide(URL(string: url)!, kind: kind)
    }

    func testOwnOriginStaysInside() {
        XCTAssertEqual(decide("https://desktop.nexus.gerege.net/apps?x=1"), .allow)
        XCTAssertEqual(decide("https://DESKTOP.nexus.gerege.net:443/"), .allow)
    }

    func testNamedAuthOriginStaysInside() {
        XCTAssertEqual(decide("https://ca.gerege.mn/approve"), .allow)
    }

    func testSchemeHostAndPortAreAllCompared() {
        XCTAssertEqual(decide("http://desktop.nexus.gerege.net/"), .openExternally)
        XCTAssertEqual(decide("https://desktop.nexus.gerege.net:8443/"), .openExternally)
        XCTAssertEqual(decide("https://evil-desktop.nexus.gerege.net/"), .openExternally)
        XCTAssertEqual(decide("https://desktop.nexus.gerege.net.evil.example/"), .openExternally)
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
        XCTAssertEqual(decide("https://desktop.nexus.gerege.net/report", .newWindow), .openExternally)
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
        let p = WorkAreaPolicy(baseURL: URL(string: "https://mobile.nexus.gerege.net")!,
                               authOrigins: ["http://idp.example.com", "not a url"])!
        XCTAssertEqual(p.allowedOrigins, [p.ownOrigin])
    }

    func testBridgeAcceptsOnlyTheOwnOriginInTheMainFrame() {
        let own = WebOrigin(string: "https://desktop.nexus.gerege.net")
        XCTAssertTrue(policy.acceptsBridgeMessage(isMainFrame: true, origin: own))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: false, origin: own))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: true, origin: WebOrigin(string: "https://ca.gerege.mn")))
        XCTAssertFalse(policy.acceptsBridgeMessage(isMainFrame: true, origin: nil))
    }

    func testOriginFromWebKitParts() {
        XCTAssertEqual(WebOrigin(scheme: "https", host: "desktop.nexus.gerege.net", port: 0),
                       WebOrigin(string: "https://desktop.nexus.gerege.net"))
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
        let origin = try XCTUnwrap(WebOrigin(string: "https://desktop.nexus.gerege.net"))
        let source = ShellScript.source(manifest: .macOS, formFactor: "desktop", origin: origin)
        XCTAssertFalse(source.contains(ShellScript.configMarker))
        XCTAssertTrue(source.contains("\"platform\":\"macos\""))
        XCTAssertTrue(source.contains("\"origin\":\"https:\\/\\/desktop.nexus.gerege.net\"")
                      || source.contains("\"origin\":\"https://desktop.nexus.gerege.net\""))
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
        XCTAssertTrue(ShellManifest.iOS.handles("shell.openPane"))
        XCTAssertFalse(ShellManifest.iOS.handles("camera.scan"))
        XCTAssertTrue(ShellManifest.macOS.handles("shell.openPane"))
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

final class SavedItemTests: XCTestCase {
    private let ok: [String: Any] = ["id": "tuul-river/B-0304", "path": "/units/?project=tuul-river&unit=B-0304",
                                     "title": "B-0304 · Туулын Эрэг", "subtitle": "3 өрөө · 80.0 м²",
                                     "rows": [["label": "Борлуулалт", "value": "Сул"]]]

    func testParsesTheContractShape() throws {
        let item = try XCTUnwrap(SavedItem.parse(ok))
        XCTAssertEqual(item.rows, [.init(label: "Борлуулалт", value: "Сул")])
        XCTAssertNotNil(SavedItem.parse(["id": "a", "path": "/", "title": "t"]))
    }

    func testRejectsAnythingOutsideTheLimits() {
        let bad: [[String: Any]] = [
            ["id": "a b"], ["id": String(repeating: "a", count: 129)], ["path": "https://evil.mn/"],
            ["path": "//evil.mn/x"], ["title": ""], ["title": String(repeating: "т", count: 201)],
            ["rows": Array(repeating: ["label": "a", "value": "b"], count: 7)], ["rows": [["label": "a"]]],
            ["rows": "x"],
        ]
        for patch in bad {
            XCTAssertNil(SavedItem.parse(ok.merging(patch) { $1 }), "\(patch)")
        }
    }

    func testUpsertReplacesByIDAndCapsTheList() throws {
        let a = try XCTUnwrap(SavedItem.parse(ok))
        let b = try XCTUnwrap(SavedItem.parse(ok.merging(["id": "b"]) { $1 }))
        XCTAssertEqual(SavedItem.upsert(a, into: [b, a])?.map(\.id), [a.id, "b"])
        let full = (0..<SavedItem.maxItems).compactMap { SavedItem.parse(ok.merging(["id": "x\($0)"]) { $1 }) }
        XCTAssertNil(SavedItem.upsert(a, into: full))
        XCTAssertNotNil(SavedItem.upsert(full[0], into: full)) // replacing never grows the list
    }
}

final class RouteConfigTests: XCTestCase {
    private func parse(_ s: String) -> RouteConfig? { RouteConfig.parse(Data(s.utf8)) }

    func testLongestPrefixWinsAndUnknownIsWeb() throws {
        let c = try XCTUnwrap(parse(#"{"version":1,"rules":[{"prefix":"/units/","open":"native:dashboard"},{"prefix":"/units/print","open":"external"},{"prefix":"/3d/","open":"web"}]}"#))
        XCTAssertEqual(c.action(for: "/units/?project=a"), .native("dashboard"))
        XCTAssertEqual(c.action(for: "/units/print?x"), .external)
        XCTAssertEqual(c.action(for: "/3d/"), .web)
        XCTAssertEqual(c.action(for: "/apps"), .web)
        XCTAssertEqual(RouteConfig.empty.action(for: "/units/"), .web)
    }

    func testRejectsTheWholeFileOnAnyBadRule() {
        for s in [#"{"version":2,"rules":[]}"#, #"{"rules":[]}"#, "[]", "nope",
                  #"{"version":1,"rules":[{"prefix":"units","open":"web"}]}"#,
                  #"{"version":1,"rules":[{"prefix":"//evil.mn/","open":"web"}]}"#,
                  #"{"version":1,"rules":[{"prefix":"/a","open":"native:Bad"}]}"#,
                  #"{"version":1,"rules":[{"prefix":"/a","open":"native:"}]}"#,
                  #"{"version":1,"rules":[{"prefix":"/a","open":"modal"}]}"#] {
            XCTAssertNil(parse(s), s)
        }
        XCTAssertEqual(parse(#"{"version":1,"rules":[]}"#), .empty)
    }
}
