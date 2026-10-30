import { brandAssetResponse } from "@/shell/brand-assets";

/**
 * The deployment's own pictures, at `/brand/…`.
 *
 * A distribution mounts its `brand/` directory read-only into this container
 * (`../brand:/brand:ro`) for copy.json, and until now that was all it could do
 * with it: a logo or a screenshot in the same directory had no address, so
 * `BRAND_LOGO_URL` had to point at some other host. This gives the directory
 * one, on the shell's own origin — no extra vhost, no CORS, and the image the
 * landing page names is served by the same container that names it.
 *
 * Images and fonts only; see src/shell/brand-assets.ts for why the directory is not
 * simply exposed.
 */
export const dynamic = "force-dynamic";

// Typed by hand rather than with Next's generated `RouteContext`: that global
// exists only after `next build`/`next typegen`, and CI typechecks first.
type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, ctx: Context) {
  const { path } = await ctx.params;
  return brandAssetResponse(path, request.headers);
}

export async function HEAD(request: Request, ctx: Context) {
  const { path } = await ctx.params;
  const response = await brandAssetResponse(path, request.headers);
  return new Response(null, { status: response.status, headers: response.headers });
}
