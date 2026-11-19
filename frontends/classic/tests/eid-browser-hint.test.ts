// @vitest-environment node
//
// The App2App return hint: which browser the citizen started in.
//
// The e-ID app opens the callback in the system default browser unless the URL
// says otherwise, so a citizen who signed in from Chrome lands in Safari and
// loses the tab they came from. `browserHint` is the half of that fix which
// lives here: it turns a user agent into the parameter the app reads
// (`retScheme` on iOS, `retPkg` on Android). The app only honours values it
// knows, so a typo here is a silent fall back to the default browser — which
// is exactly the bug — hence the table below.

import { expect, test } from "vitest";

import { browserHint, inAppBrowser } from "@/features/auth/eid-login";

const ios = (token: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ${token}`;
const android = (token: string) => `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 ${token}`;

const cases: Array<[string, string]> = [
  [ios("CriOS/120"), "?retScheme=googlechromes"],
  [ios("EdgiOS/120"), "?retScheme=microsoft-edge-https"],
  [ios("FxiOS/120"), "?retScheme=firefox"],
  [ios("OPT/4.0"), "?retScheme=touch-https"],
  [ios("OPiOS/16"), "?retScheme=opera-https"],
  [ios("Mobile DuckDuckGo/7"), "?retScheme=ddgQuickLink"],
  [android("Chrome/120 Mobile"), "?retPkg=com.android.chrome"],
  [android("Chrome/120 Mobile EdgA/120"), "?retPkg=com.microsoft.emmx"],
  [android("Chrome/120 Mobile OPR/80"), "?retPkg=com.opera.browser"],
  [android("Opera Mini/80 OPR/80 Chrome/120"), "?retPkg=com.opera.mini.native"],
  [android("SamsungBrowser/23 Chrome/115"), "?retPkg=com.sec.android.app.sbrowser"],
  [android("YaBrowser/24.1 Chrome/120"), "?retPkg=com.yandex.browser"],
  [android("Firefox/120"), "?retPkg=org.mozilla.firefox"],
  [android("DuckDuckGo/5 Chrome/120"), "?retPkg=com.duckduckgo.mobile.android"],
  [android("Vivaldi/6 Chrome/120"), "?retPkg=com.vivaldi.browser"],
  [android("UCBrowser/13 Chrome/120"), "?retPkg=com.UCMobile.intl"],
];

test.each(cases)("%s → %s", (ua, expected) => {
  expect(browserHint(ua)).toBe(expected);
});

// Every hint is one the e-ID app honours. Its allowlists (iOS retScheme,
// Android retPkg, EidApp.kt RETURN_BROWSER_PACKAGES) are the source; a value
// outside them is dropped by the app and the citizen lands in the default
// browser — the same as no hint, with a line of code pretending otherwise.
const IOS_ALLOWED = ["googlechromes", "microsoft-edge-https", "opera-https", "touch-https", "ddgQuickLink", "firefox"];
const ANDROID_ALLOWED = [
  "com.android.chrome",
  "com.microsoft.emmx",
  "org.mozilla.firefox",
  "com.sec.android.app.sbrowser",
  "com.opera.browser",
  "com.opera.mini.native",
  "com.brave.browser",
  "com.yandex.browser",
  "com.duckduckgo.mobile.android",
  "com.vivaldi.browser",
  "com.UCMobile.intl",
  "com.naver.whale",
];
test.each(cases)("%s is on the e-ID app's allowlist", (_ua, expected) => {
  const [name, value] = expected.slice(1).split("=");
  expect((name === "retScheme" ? IOS_ALLOWED : ANDROID_ALLOWED).map((v) => v.toLowerCase())).toContain(
    decodeURIComponent(value).toLowerCase(),
  );
});

// Focus and Yandex on iOS have no hint the app would honour: Focus says FxiOS
// (and so gets Firefox's), Yandex's open-url form is unconfirmed.
test("no invented iOS hints", () => {
  expect(browserHint(ios("YaBrowser/24.1 Mobile/15E148 Safari/604.1"))).toBe("");
});

// iPadOS Safari asks for the desktop site and says "Macintosh"; only the
// touch points tell it from a Mac.
test("an iPad that says Macintosh is iOS when it has touch points", () => {
  const ipad =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120 Version/17.0 Safari/605.1.15";
  expect(browserHint(ipad, 5)).toBe("?retScheme=googlechromes");
  expect(browserHint(ipad, 0)).toBe("");
});

// A desktop browser never gets here (the callback is same-device only), and a
// phone browser nobody has a scheme for — Brave, whose user agent is a copy of
// Safari's — must not be guessed at: no hint means the app opens the default
// browser, which is the old behaviour and still correct.
test("no hint for a desktop or unrecognised browser", () => {
  expect(browserHint("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120")).toBe("");
  expect(browserHint(ios("Version/17.0 Mobile/15E148 Safari/604.1"))).toBe("");
});

// Facebook, Messenger and Instagram open links in their own WebView, whose
// user agent carries "Chrome/" too. Sending the e-ID app back to Chrome lands
// the citizen in a browser with neither the session nor the cookie, so these
// get no hint at all.
const inApp = [
  "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36",
  android("Chrome/120 Mobile [FB_IAB/FB4A;FBAV/450.0.0.0;]"),
  android("Chrome/120 Mobile [FBAN/EMA;FBAV/400.0.0;]"),
  android("Chrome/120 Mobile Instagram 300.0.0.0 Android"),
];

test.each(inApp)("in-app browser %s → no hint", (ua) => {
  expect(inAppBrowser(ua)).toBe(true);
  expect(browserHint(ua)).toBe("");
});

test("a plain Chrome is not an in-app browser", () => {
  expect(inAppBrowser(android("Chrome/120 Mobile Safari/537.36"))).toBe(false);
});
