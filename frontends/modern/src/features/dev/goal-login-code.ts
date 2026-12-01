/**
 * «{brand}-аар нэвтрүүлэх»'s code: what goes into the partner's app, filled with this deployment's real issuer and
 * the app's client_id — never its secret, which is shown once and kept nowhere (<client_secret>). Exactly what
 * internal/workspace/ssoprovider accepts: authorization code + PKCE (S256 only), client_credentials for a machine.
 */
import type { OAuth2Client } from "@/shell/api";

export type Plat = "web" | "mobile" | "server";

/** A sign-in tried from here: the app's own authorization request, PKCE and all, in a new tab. */
export async function tryLogin(ep: Record<string, string>, app: OAuth2Client) {
  const b64 = (bytes: Uint8Array) =>
    btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const q = new URLSearchParams({
    response_type: "code",
    client_id: app.client_id,
    redirect_uri: app.redirect_uris[0] ?? "",
    scope: app.scopes.join(" "),
    state: crypto.randomUUID(),
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  window.open(`${ep.authorization_endpoint ?? `${ep.issuer ?? ""}/oauth2/auth`}?${q}`, "_blank", "noopener");
}

export function loginCode(p: Plat, ep: Record<string, string>, app?: OAuth2Client): { title: string; code: string }[] {
  const issuer = ep.issuer || "<issuer>";
  const id = app?.client_id ?? "<client_id>";
  const back = app?.redirect_uris[0] ?? (p === "mobile" ? "com.example.app:/callback" : "https://app.example.mn/callback");
  const scopes = (app?.scopes ?? ["openid", "profile", "email"]).join(" ");
  const token = ep.token_endpoint || `${issuer}/oauth2/token`;
  if (p === "server")
    return [
      {
        title: "client_credentials",
        code: `# a system with no person: an access_token only (no id_token, no refresh_token)
curl -X POST ${token} \\
  -u "${id}:<client_secret>" \\
  -d grant_type=client_credentials \\
  -d scope="${app?.scopes.join(" ") || "erp.read"}"`,
      },
    ];
  if (p === "mobile")
    return [
      {
        title: "1 · authorize (PKCE, S256)",
        code: `GET ${ep.authorization_endpoint || `${issuer}/oauth2/auth`}
  ?response_type=code
  &client_id=${id}
  &redirect_uri=${encodeURIComponent(back)}
  &scope=${encodeURIComponent(scopes)}
  &state=<random>
  &code_challenge=<BASE64URL(SHA256(verifier))>
  &code_challenge_method=S256`,
      },
      {
        title: "2 · token — no secret, the verifier instead",
        code: `curl -X POST ${token} \\
  -d grant_type=authorization_code \\
  -d client_id=${id} \\
  -d code=<code> \\
  -d redirect_uri=${back} \\
  -d code_verifier=<verifier>
# AppAuth (iOS, Android) and oidc-client-ts (SPA) do all of this from the issuer:
#   ${ep.discovery || `${issuer}/.well-known/openid-configuration`}`,
      },
    ];
  return [
    {
      title: "Node 18+ · npm i jose",
      code: `import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const ISSUER = "${issuer}";
const CLIENT_ID = "${id}";
const REDIRECT_URI = "${back}";
const b64url = (b) => b.toString("base64url");

// 1. Before redirecting: keep verifier, state and nonce in the user's session.
export function startSignIn() {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(16)), nonce = b64url(randomBytes(16));
  const url = new URL("${ep.authorization_endpoint || `${issuer}/oauth2/auth`}");
  url.search = new URLSearchParams({
    response_type: "code", client_id: CLIENT_ID, redirect_uri: REDIRECT_URI,
    scope: "${scopes}", state, nonce,
    code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  return { url: url.toString(), verifier, state, nonce };
}

// 2. On the callback: check state, exchange the code, verify the id_token.
const jwks = createRemoteJWKSet(new URL("${ep.jwks_uri || `${issuer}/.well-known/jwks.json`}"));

export async function finishSignIn(code, saved) {
  const res = await fetch("${token}", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(CLIENT_ID + ":" + process.env.CLIENT_SECRET).toString("base64"),
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT_URI, code_verifier: saved.verifier }),
  });
  const tokens = await res.json();
  if (!res.ok) throw new Error(tokens.error + ": " + tokens.error_description);
  const { payload } = await jwtVerify(tokens.id_token, jwks, { issuer: ISSUER, audience: CLIENT_ID, algorithms: ["RS256"] });
  if (payload.nonce !== saved.nonce) throw new Error("nonce mismatch");
  return { user: payload, accessToken: tokens.access_token };
}`,
    },
  ];
}

export type UriKind = "https" | "loopback" | "custom";
/** What rule a return address falls under: https, http on the loopback, or an app's own scheme. */
export function uriKind(uri: string): UriKind {
  try {
    const u = new URL(uri);
    return u.protocol === "https:" ? "https" : u.protocol === "http:" ? "loopback" : "custom";
  } catch {
    return "custom";
  }
}

export const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
