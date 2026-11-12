/**
 * Android App Links: verifies `nexus.gerege.net` for the Android app, so the e-ID
 * return (`/auth/eid/callback?to=app`) opens the app instead of the browser —
 * the counterpart of ../apple-app-site-association. The app's intent-filter
 * claims only that path (`appLinksPathPrefix`).
 *
 * ANDROID_APP_PACKAGE and ANDROID_CERT_SHA256 (comma-separated, colon form as
 * `apksigner verify --print-certs` or `pm get-app-links` prints it) name the
 * app. Android checks this when the app is installed.
 *
 * A production deployment names a signing key only when ANDROID_CERT_SHA256 is
 * set. Until then the list is empty: no app is verified for this host, the
 * return opens in the browser, and the callback page hands it on to the app's
 * own scheme. Until 2026-11-12 the unset default was a debug keystore's
 * fingerprint, in production too — whoever holds that keystore could have built
 * an app Android would open for this host's links.
 */
export const dynamic = "force-dynamic";

// The debug keystore that builds the APKs of a development machine. Named only
// outside production, so a debug build's link verifies against a local server.
const DEBUG_CERT = "76:2D:82:AE:84:51:EE:60:E4:48:40:D9:39:90:77:D3:8B:69:9B:81:24:70:BD:0C:8C:91:5C:A9:E3:D7:8F:E6";

export function GET() {
  const unset = process.env.NODE_ENV === "production" ? "" : DEBUG_CERT;
  const fingerprints = (process.env.ANDROID_CERT_SHA256 || unset)
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter(Boolean);
  const statement = {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: (process.env.ANDROID_APP_PACKAGE || "mn.gerege.nexus").trim(),
      sha256_cert_fingerprints: fingerprints,
    },
  };
  return new Response(JSON.stringify(fingerprints.length > 0 ? [statement] : []), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
  });
}
