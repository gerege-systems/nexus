/**
 * An operator's handover token, taken out of the address.
 *
 * It travels in the fragment (`/impersonate#token=…`). A fragment is never
 * sent to a server, so no proxy's access log holds it and no Referer carries
 * it; a query string is in both. The query (`?token=…`) is still read for one
 * release — a console that has not been redeployed yet builds the old link —
 * and the fragment wins when both are there.
 *
 * Reading it removes it: the address bar and the history entry lose their copy
 * before the caller does anything with the token. `replaceState` rather than a
 * navigation, so the page does not load a second time.
 */
export function takeHandoverToken(): string {
  const fragment = new URLSearchParams(location.hash.slice(1)).get("token");
  const token = fragment || new URLSearchParams(location.search).get("token") || "";
  if (location.hash || location.search) history.replaceState(null, "", location.pathname);
  return token;
}
