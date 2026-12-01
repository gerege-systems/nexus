// THE RULE (docs/FRONTEND_MODERN.md; the owner, 2026-11-26: «eID апп руу шууд үсэрнэ … тэгээд заавал хаанаас үсэрсэн тэндээ
// буцаж ирнэ»): the person's press goes STRAIGHT to e-ID's app — openEidApp below, no second tap, no page in between —
// and the app returns to the page that left (the request's callback).
//
// What that link is depends on the browser — measured 2026-11-26, not assumed:
//   • Safari hands the CA's https link (a Universal Link, ca.eidmongolia.mn/dl) to the app on a tap.
//   • Chrome, Firefox, Edge… on an iPhone do NOT: they load the CA's /dl page, whose own script goes to
//     eidmongolia://approve?deviceLink=… 300 ms later. A script's launch is what the browser asks about
//     («This site is trying to open another application — Allow / Don't allow»).
// So in those browsers the address gone to is the app's own — the very one the CA's page would go to — and the CA's
// page is never loaded. NEVER navigate to the raw CA link: always through eidAppHref / openEidApp.
// public/eid-login.js carries the same function (it is a standalone file).
export function eidAppHref(link: string): string {
  if (typeof navigator === "undefined" || !link) return link;
  const ua = navigator.userAgent;
  return /iPhone|iPod|iPad/.test(ua) && /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo/.test(ua)
    ? "eidmongolia://approve?deviceLink=" + encodeURIComponent(link)
    : link;
}

/** The jump itself, straight after the press that asked for the link. The only script navigation to e-ID there is. */
export function openEidApp(link: string): void {
  if (link) window.location.href = eidAppHref(link);
}
