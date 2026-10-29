/**
 * iOS associated domain: brings the eID return (`/auth/eid/callback`) back to
 * the iOS app instead of Safari.
 *
 * The app cannot ask for `gerege-nexus://auth`: the eID app only opens schemes
 * its own `LSApplicationQueriesSchemes` lists, so it approves and stays put.
 * It does open https, and with `applinks:<host>` in the app's entitlements iOS
 * hands this path to the app. Only the paths the app itself finishes — claiming
 * the whole domain would pull every nexus link out of the browser:
 *
 *  - `/auth/eid/callback?to=app`, the eID return above — only with `to=app`,
 *    which the app puts on its own return (AppConfig.appToAppCallback). A
 *    sign-in started in Safari returns to the same path without it and must
 *    stay in Safari: claiming the bare path pulled it into the app;
 *  - `/pay/*`, a «pay with the app» link (`/pay/<token>`) or a terminal's
 *    sticker (`/pay/t/<code>`) that a distribution's mini app module mints
 *    (merchant-payments). A phone with the app opens the payment there; one
 *    without it, and every computer, gets the public page (app/pay), which
 *    shows the payment and a QR of this same address. A deployment without
 *    that module serves those pages as "link not found", so listing the path
 *    costs it nothing.
 *
 * Served by Next rather than nginx so it ships with every deploy; Apple wants
 * `application/json`, which a file in public/ without an extension is not.
 * iOS reads it when the app is installed, so reinstall after changing it.
 *
 * APPLE_APP_IDS (comma-separated `TEAMID.bundle.id`) lets a distribution name
 * its own app; the default is Gerege Nexus's (native-apps/mobile/ios/Brand.xcconfig).
 *
 * The same ids are listed under `webcredentials`: that is what lets the app use
 * this host's passkeys (the WebAuthn RP ID is the web origin's host,
 * backend/internal/workspace/auth/passkey.go). Without it iOS refuses every
 * passkey request with "application is not associated with domain".
 *
 * APPLE_APP_CLIP_IDS (same form, `TEAMID.bundle.id.Clip`) adds `appclips`:
 * an App Clip may then open from this host's links — a sticker's
 * `/pay/t/<code>` on a phone without the full app — once App Store Connect has
 * the matching App Clip experience. Unset, the key is left out, as before;
 * naming a Clip that does not exist yet costs nothing.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const appIDs = (process.env.APPLE_APP_IDS || "CQTHTD6YJQ.mn.gerege.nexus.ios")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const clipIDs = (process.env.APPLE_APP_CLIP_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const body: Record<string, unknown> = {
    applinks: {
      details: [
        {
          appIDs,
          components: [
            { "/": "/auth/eid/callback", "?": { to: "app" }, comment: "eID return to the app" },
            { "/": "/pay/*", comment: "Gerege App-аар төлөх" },
          ],
        },
      ],
    },
    webcredentials: { apps: appIDs },
  };
  if (clipIDs.length > 0) body.appclips = { apps: clipIDs };
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
  });
}
