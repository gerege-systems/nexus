/**
 * The way back to the platform an external app was opened from.
 *
 * A platform that sends somebody out to an external app adds its own origin to
 * the link (`withReturn`). The app — another Nexus deployment, the same shell —
 * keeps that origin for the tab (`rememberReturn`) and draws a bar that leads
 * back to it. Only the origin travels, never the path: the link is opened with
 * rel="noreferrer" so the page somebody was on is not handed over, and this
 * must not hand it over by another route.
 *
 * ponytail: any https origin is accepted and its host is printed on the bar, so
 * a crafted link can only offer "back to <a host you can read>". An allowlist
 * (NEXT_PUBLIC_RETURN_ORIGINS) is the upgrade if that ever proves too loose.
 */
export const RETURN_PARAM = "nexus_return";
const KEY = "nexus.return";

/** An https origin, or nothing. */
export function returnOrigin(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

/** The external link, carrying this platform's origin. */
export function withReturn(href: string, origin: string): string {
  const back = returnOrigin(origin);
  if (!back) return href;
  try {
    const url = new URL(href);
    if (url.origin === back) return href;
    url.searchParams.set(RETURN_PARAM, back);
    return url.href;
  } catch {
    return href;
  }
}

/**
 * Reads the origin off the address on arrival and keeps it for this tab, so it
 * outlives the sign-in round trip that drops the query string. Returns the
 * origin to offer, if any — never this deployment's own.
 */
export function rememberReturn(location: { search: string; origin: string }, store: Storage | undefined): string | undefined {
  const arrived = returnOrigin(new URLSearchParams(location.search).get(RETURN_PARAM));
  try {
    if (arrived) store?.setItem(KEY, arrived);
    const kept = arrived || returnOrigin(store?.getItem(KEY));
    return kept && kept !== location.origin ? kept : undefined;
  } catch {
    return arrived && arrived !== location.origin ? arrived : undefined;
  }
}

export function forgetReturn(store: Storage | undefined): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // A storage that refuses is a bar that comes back on the next page; harmless.
  }
}
