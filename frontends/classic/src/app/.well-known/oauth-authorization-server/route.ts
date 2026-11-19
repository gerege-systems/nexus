import { request } from "@/shared/api/request";

// The authorization server's metadata (RFC 8414) where an MCP client looks for
// it first. The API publishes the same document as OpenID discovery, which
// every deployment's proxy already routes; this hands that on, so no proxy has
// to learn a new path (backend ssoprovider/discovery.go, person/received.go).
export async function GET() {
  const base = process.env.API_INTERNAL_URL;
  if (!base) return new Response(null, { status: 404 });
  try {
    const doc = await request<unknown>("/.well-known/openid-configuration", {
      base: base.replace(/\/api\/v1\/?$/, ""),
      next: { revalidate: 300 },
      timeout: false,
    });
    return Response.json(doc);
  } catch {
    return new Response(null, { status: 502 });
  }
}
