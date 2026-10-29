// swift-tools-version: 5.9
//
// GeregeShellKit — the part of the macOS and iOS shells that can be tested
// without a window: the work area's navigation allowlist, bridge message
// validation, the `gerege-nexus://auth` deep link parser and the bridge script
// itself (generated from native-apps/shared by gen-shell.mjs).
//
// Pure Foundation on purpose: WebKit types stay in the apps, which adapt
// `WKNavigationAction` / `WKScriptMessage` into the values this package decides on.
import PackageDescription

let package = Package(
    name: "GeregeShellKit",
    platforms: [
        .macOS(.v14),
        .iOS(.v16),
    ],
    products: [
        .library(name: "GeregeShellKit", targets: ["GeregeShellKit"]),
    ],
    targets: [
        .target(name: "GeregeShellKit", path: "Sources/GeregeShellKit"),
        .testTarget(
            name: "GeregeShellKitTests",
            dependencies: ["GeregeShellKit"],
            path: "Tests/GeregeShellKitTests"
        ),
    ]
)
