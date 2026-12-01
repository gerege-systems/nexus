/**
 * An address somebody else's data put into an `href`, or nothing.
 *
 * A sidebar entry's `external_url` comes from an app's manifest, not from this
 * code, and an `<a href>` runs whatever scheme it is given — `javascript:`
 * first among them. Only an absolute http(s) URL is a place to go; anything
 * else is dropped, which costs a menu entry rather than a session.
 */
export function httpUrl(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return undefined;
  }
  return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : undefined;
}
