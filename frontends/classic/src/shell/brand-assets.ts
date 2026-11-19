import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Serving files out of the deployment's mounted `brand/` directory.
 *
 * The directory is an operator's, mounted read-only, and it also holds
 * copy.json and media.json — configuration, not pictures. So nothing is served
 * by default: a file has to be a picture or a font by its extension, inside the
 * directory after every symlink is resolved, and not hidden. A typo in a
 * deployment's media.json then costs a 404, and a curious visitor asking for
 * `/brand/copy.json` or `/brand/../etc/passwd` gets the same answer.
 *
 * SVG is allowed because a logo is very often one, and is served under a
 * sandboxing Content-Security-Policy: an SVG is a document that can carry
 * script, and opened directly (not through `<img>`, which never runs it) that
 * script would run on this origin.
 */

const TYPES: Record<string, string> = {
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

/** Big enough for a 2x hero; small enough that a stray video is refused. */
const MAX_BYTES = 8 * 1024 * 1024;

export function brandDir(env: NodeJS.ProcessEnv = process.env): string {
  return (env.BRAND_DIR ?? "").trim() || "/brand";
}

/** The content type a name may be served as, or null when it may not be. */
export function brandAssetType(segments: string[]): string | null {
  if (segments.length === 0 || segments.length > 8) return null;
  for (const segment of segments) {
    // Hidden files and directories (.git, .env) and anything that is not one
    // plain path segment. The router has already decoded %2F, so a slash or a
    // backslash inside a segment is somebody trying something.
    if (!segment || segment.startsWith(".") || /[/\\\0]/.test(segment)) return null;
  }
  const ext = path.extname(segments[segments.length - 1]).toLowerCase();
  return TYPES[ext] ?? null;
}

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

export async function brandAssetResponse(
  segments: string[],
  requestHeaders: Headers,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Response> {
  const type = brandAssetType(segments);
  if (!type) return notFound();

  let file: string;
  let size: number;
  let mtime: number;
  try {
    const root = await fs.realpath(brandDir(env));
    file = await fs.realpath(path.join(root, ...segments));
    // After symlinks: a link inside brand/ pointing out of it is refused like
    // a `..` would be.
    if (!file.startsWith(root + path.sep)) return notFound();
    const stat = await fs.stat(file);
    if (!stat.isFile() || stat.size > MAX_BYTES) return notFound();
    size = stat.size;
    mtime = Math.floor(stat.mtimeMs);
  } catch {
    return notFound();
  }

  const etag = `W/"${size.toString(36)}-${mtime.toString(36)}"`;
  const headers: Record<string, string> = {
    "content-type": type,
    // An hour fresh, a day stale-while-revalidate: a deployment that replaces a
    // screenshot under the same name sees it within the hour, and a returning
    // visitor never waits for a revalidation to paint.
    "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
    etag,
    "x-content-type-options": "nosniff",
  };
  if (type === "image/svg+xml") {
    headers["content-security-policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }

  const match = requestHeaders.get("if-none-match");
  if (match && match.split(",").some((candidate) => candidate.trim() === etag)) {
    return new Response(null, { status: 304, headers });
  }

  try {
    const body = await fs.readFile(file);
    headers["content-length"] = String(body.byteLength);
    return new Response(new Uint8Array(body), { status: 200, headers });
  } catch {
    return notFound();
  }
}
