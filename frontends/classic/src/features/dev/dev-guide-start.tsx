"use client";

/**
 * «Quickstart» (/dev/start): from nothing to a working "Sign in with <brand>" —
 * register a client, add a redirect URI, pick scopes, then the authorization
 * code flow with PKCE. Every endpoint, error and lifetime here is what
 * internal/workspace/ssoprovider actually serves; keep it so.
 */

import { I, useSay } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import { CardGrid, Code, Facts, MainAction, PageBody, PageFoot, PageHead, Section, Steps } from "@/features/dev/developer-site";

const authorizeUrl = `<issuer>/oauth2/auth
  ?response_type=code
  &client_id=app_myshop_k3j9x2qa
  &redirect_uri=https%3A%2F%2Fapp.example.mn%2Fcallback
  &scope=openid%20profile%20email
  &state=af0ifjsldkj
  &nonce=n-0S6_WzA2Mj
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256`;

const callback = `HTTP/1.1 302 Found
Location: https://app.example.mn/callback?code=4f1c…e9a2&state=af0ifjsldkj`;

const tokenCurl = `curl -X POST <issuer>/oauth2/token \\
  -u "app_myshop_k3j9x2qa:sec_…" \\
  -d grant_type=authorization_code \\
  -d code=4f1c…e9a2 \\
  -d redirect_uri=https://app.example.mn/callback \\
  -d code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`;

const tokenResponse = `{
  "access_token": "gat_…",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "openid profile email",
  "id_token": "eyJhbGciOiJSUzI1NiIsImtpZCI6Ii4uLiIsInR5cCI6IkpXVCJ9…"
}`;

const userinfoCurl = `curl <issuer>/oauth2/userinfo \\
  -H "Authorization: Bearer gat_…"

{
  "sub": "8d3e…-…",
  "tenant_id": "1b7a…-…",
  "tenant_slug": "myshop",
  "name": "Бат Дорж",
  "email": "bat@example.mn",
  "email_verified": true
}`;

const tsSample = `// Node 18+ · npm i jose
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const ISSUER = "<issuer>";
const CLIENT_ID = "app_myshop_k3j9x2qa";
const REDIRECT_URI = "https://app.example.mn/callback";
const b64url = (b: Buffer) => b.toString("base64url");

// 1. Before redirecting: keep verifier, state and nonce in the user's session.
export function startSignIn() {
  const verifier = b64url(randomBytes(32)); // 43 chars
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(16));
  const nonce = b64url(randomBytes(16));
  const url = new URL(ISSUER + "/oauth2/auth");
  url.search = new URLSearchParams({
    response_type: "code", client_id: CLIENT_ID, redirect_uri: REDIRECT_URI,
    scope: "openid profile email", state, nonce,
    code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  return { url: url.toString(), verifier, state, nonce };
}

// 2. On /callback: check state, exchange the code, verify the id_token.
const jwks = createRemoteJWKSet(new URL(ISSUER + "/.well-known/jwks.json"));

export async function finishSignIn(code: string, saved: { verifier: string; nonce: string }) {
  const res = await fetch(ISSUER + "/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(CLIENT_ID + ":" + process.env.CLIENT_SECRET).toString("base64"),
    },
    body: new URLSearchParams({
      grant_type: "authorization_code", code,
      redirect_uri: REDIRECT_URI, code_verifier: saved.verifier,
    }),
  });
  const tokens = await res.json();
  if (!res.ok) throw new Error(tokens.error + ": " + tokens.error_description);

  const { payload } = await jwtVerify(tokens.id_token, jwks, {
    issuer: ISSUER, audience: CLIENT_ID, algorithms: ["RS256"],
  });
  if (payload.nonce !== saved.nonce) throw new Error("nonce mismatch");
  return { user: payload, accessToken: tokens.access_token };
}`;

export default function DevGuideStart() {
  const say = useSay();
  const brand = useBrand();

  return (
    <PageBody>
      <PageHead
        eyebrow={say("Эхлэх", "Quickstart")}
        title={
          <>
            {say("Анхны ", "Your first ")}
            <span>{say(`«${brand.name}-ээр нэвтрэх»`, `“Sign in with ${brand.name}”`)}</span>
            {say(" товч — дөрвөн алхмаар", " button, in four steps")}
          </>
        }
        lead={say(
          "Клиент бүртгэж, буцах хаяг нэмж, scope сонгоод authorization code + PKCE урсгалыг холбоно. Доорх жишээнүүд provider-ийн яг хүлээн авдаг хүсэлт, хариу.",
          "Register a client, add a redirect URI, choose scopes, then wire up the authorization code flow with PKCE. The samples below are exactly what the provider accepts and returns.",
        )}
      />
      <div className="mt-6 flex flex-wrap gap-3">
        <MainAction />
      </div>

      <Section
        id="setup"
        eyebrow={say("Бэлтгэл", "Setup")}
        title={say("Консол дээр дөрвөн алхам", "Four steps in the console")}
        lead={say(
          "Клиент ба түлхүүр нь байгууллагынх — эхлээд зөв ажлын талбарт ажиллаж буйгаа шалга (/dev/workspace).",
          "Clients and keys belong to an organisation — first check you are in the right workspace (/dev/workspace).",
        )}
      >
        <Steps
          items={[
            {
              title: say("Энэ сайтад нэвтрэх", "Sign in to this site"),
              text: say(
                `${brand.name}-ийн бүртгэлээрээ нэвтэрнэ — хөгжүүлэгч бол энгийн хэрэглэгч.`,
                `Use your ${brand.name} account — a developer is an ordinary user.`,
              ),
            },
            {
              title: say("Клиент бүртгэх", "Register a client"),
              text: say(
                "/dev/apps → client_id (app_…) ба client_secret (sec_…). Secret зөвхөн нэг удаа харагдана.",
                "/dev/apps → a client_id (app_…) and client_secret (sec_…). The secret is shown once.",
              ),
            },
            {
              title: say("Буцах хаяг нэмэх", "Add a redirect URI"),
              text: say(
                "/dev/apps/redirects — яг таарах ёстой. HTTPS, эсвэл localhost дээр http.",
                "/dev/apps/redirects — matched exactly. HTTPS, or http on localhost.",
              ),
            },
            {
              title: say("Scope сонгох", "Choose scopes"),
              text: say(
                "/dev/apps/scopes — openid заавал; profile, email, phone, offline_access…",
                "/dev/apps/scopes — openid is required; then profile, email, phone, offline_access…",
              ),
            },
          ]}
        />
        <div className="mt-4">
          <Facts
            rows={[
              [
                say("Клиентийн төрөл", "Client type"),
                say(
                  "confidential (сервертэй веб апп, secret-тэй) эсвэл public (мобайл, SPA — secret-гүй, зөвхөн PKCE). Бүртгэсний дараа солигдохгүй.",
                  "confidential (a web app with a server, has a secret) or public (mobile, SPA — no secret, PKCE only). Fixed after registration.",
                ),
              ],
              [
                say("Буцах хаягийн дүрэм", "Redirect URI rules"),
                say(
                  "Абсолют URL; fragment (#), wildcard (*), user:pass@ хориотой; https хост нь операторын зөвшөөрсөн жагсаалтад байх ёстой. Custom scheme (com.example.app:/cb) зөвхөн public клиентэд.",
                  "Absolute URL; no fragment (#), wildcard (*) or user:pass@; an https host must be on the operator's allowlist. Custom schemes (com.example.app:/cb) for public clients only.",
                ),
              ],
              [
                say("Анхдагч утга", "Defaults"),
                say(
                  "grant: authorization_code, refresh_token · scope: openid, profile, erp.read — хэрэгтэйгээ л үлдээ.",
                  "grants: authorization_code, refresh_token · scopes: openid, profile, erp.read — keep only what you need.",
                ),
              ],
            ]}
          />
        </div>
      </Section>

      <Section
        id="authorize"
        eyebrow={say("Алхам 1", "Step 1")}
        title={say("Хэрэглэгчийг authorize руу явуулах", "Send the user to authorize")}
        lead={say(
          "PKCE бүх клиентэд заавал, зөвхөн S256. code_verifier (43–128 тэмдэгт), state, nonce-оо session-д хадгал.",
          "PKCE is required for every client, S256 only. Keep the code_verifier (43–128 characters), state and nonce in the session.",
        )}
      >
        <Code label="GET <issuer>/oauth2/auth" code={authorizeUrl} />
        <p className="mt-3 max-w-[760px] text-sm leading-relaxed text-subtle">
          {say(
            "Session байхгүй бол provider нэвтрэх хуудас руу, scope зөвшөөрөгдөөгүй бол зөвшөөрлийн дэлгэц рүү шилжүүлнэ. scope-гүй хүсэлт клиентийн бүх бүртгэлтэй scope-ийг авна. prompt=none → login_required / consent_required; prompt=consent зөвшөөрлийг дахин асууна.",
            "With no session the provider sends the user to sign in; with scopes not yet granted, to the consent screen. A request without scope gets every scope the client registered. prompt=none → login_required / consent_required; prompt=consent asks again.",
          )}
        </p>
      </Section>

      <Section
        id="exchange"
        eyebrow={say("Алхам 2–3", "Steps 2–3")}
        title={say("Callback ба token солилт", "The callback and the token exchange")}
        lead={say(
          "Код 5 минут хүчинтэй, нэг удаа. state таарахгүй бол зогс. Код дахин ашиглавал түүгээр гаргасан бүх token цуцлагдана.",
          "The code lives 5 minutes and works once. Stop if state does not match. Replaying a code revokes every token issued from it.",
        )}
      >
        <div className="grid gap-3.5">
          <Code label={say("Буцалт", "Callback")} code={callback} />
          <Code label="POST <issuer>/oauth2/token" code={tokenCurl} />
          <Code label="200 OK" code={tokenResponse} />
        </div>
        <p className="mt-3 max-w-[760px] text-sm leading-relaxed text-subtle">
          {say(
            "Confidential клиент: HTTP Basic эсвэл client_id/client_secret form-д. Public клиент: зөвхөн client_id, secret илгээвэл invalid_client. refresh_token нь offline_access scope ба refresh_token grant хоёулаа байхад л ирнэ.",
            "Confidential client: HTTP Basic, or client_id/client_secret in the form. Public client: client_id only — sending a secret is invalid_client. A refresh_token comes only with the offline_access scope and the refresh_token grant.",
          )}
        </p>
      </Section>

      <Section
        id="identity"
        eyebrow={say("Алхам 4", "Step 4")}
        title={say("Хэрэглэгчийг таних: id_token, userinfo, JWKS", "Who signed in: id_token, userinfo, JWKS")}
        lead={say(
          "id_token бол RS256 JWT — /.well-known/jwks.json-ийн kid-ээр шалгаад iss, aud (= client_id), exp, nonce-ийг тулга. Эсвэл access token-оор userinfo асуу.",
          "The id_token is an RS256 JWT — verify it against the kid in /.well-known/jwks.json, then check iss, aud (= client_id), exp and nonce. Or ask userinfo with the access token.",
        )}
      >
        <div className="grid gap-3.5">
          <Code label="GET <issuer>/oauth2/userinfo" code={userinfoCurl} />
          <Code label="TypeScript · Node" code={tsSample} />
        </div>
      </Section>

      <Section
        id="test"
        eyebrow={say("Шалгах", "Test it")}
        title={say("Локалаар туршиж үзэх", "Try it locally")}
        lead={say(
          "http://localhost:3000/callback-ийг буцах хаягаар бүртгэ — loopback дээр http зөвшөөрөгдөнө.",
          "Register http://localhost:3000/callback as a redirect URI — http is allowed on the loopback.",
        )}
      >
        <CardGrid
          items={[
            {
              tone: "blue",
              icon: I.link,
              title: say("Discovery-г унш", "Read discovery"),
              text: say(
                "curl <issuer>/.well-known/openid-configuration — бүх endpoint тэнд.",
                "curl <issuer>/.well-known/openid-configuration — every endpoint is there.",
              ),
            },
            {
              tone: "teal",
              icon: I.eye,
              title: say("Хэрэглээг харах", "Watch the activity"),
              text: say("/dev/apps/audit — идэвхтэй token, зөвшөөрсөн хэрэглэгч.", "/dev/apps/audit — live tokens and consented users."),
              href: "/dev/apps/audit",
            },
            {
              tone: "amber",
              icon: I.refresh,
              title: say("Зөвшөөрлийг дахин асуулгах", "Re-run consent"),
              text: say(
                "prompt=consent нэм, эсвэл хэрэглээ дэлгэцээс зөвшөөрлийг буцаа.",
                "Add prompt=consent, or withdraw the consent on the activity screen.",
              ),
            },
          ]}
        />
      </Section>

      <Section
        id="errors"
        eyebrow={say("Алдаа", "Errors")}
        title={say("Түгээмэл алдаа", "Common errors")}
        lead={say(
          'Хариу: {"error", "error_description"}. redirect_uri эсвэл client буруу бол authorize JSON 400 буцаана; бусад алдаа ?error=…&state=… болж буцах хаяг руу ирнэ.',
          'Shape: {"error", "error_description"}. A bad redirect_uri or client gets a JSON 400 from authorize; every other error comes back to the redirect URI as ?error=…&state=….',
        )}
      >
        <Facts
          rows={[
            [
              "invalid_request",
              say(
                "authorize: redirect_uri is not registered for this client — /dev/apps/redirects-д яг ижлээр нэм.",
                "authorize: redirect_uri is not registered for this client — add it, character for character, in /dev/apps/redirects.",
              ),
            ],
            [
              "invalid_grant",
              say(
                "token: redirect_uri does not match the authorization request — authorize-д илгээсэн утгаа яг давт.",
                "token: redirect_uri does not match the authorization request — send the same value you sent to authorize.",
              ),
            ],
            [
              "invalid_scope",
              say(
                "unknown scope: … эсвэл scope not registered for this client: … — scope-оо /dev/apps/scopes-д нэм.",
                "unknown scope: … or scope not registered for this client: … — add the scope in /dev/apps/scopes.",
              ),
            ],
            [
              "invalid_request",
              say(
                "code_challenge is required (PKCE, RFC 7636) · code_challenge_method must be S256; plain is not accepted",
                "code_challenge is required (PKCE, RFC 7636) · code_challenge_method must be S256; plain is not accepted",
              ),
            ],
            [
              "invalid_grant",
              say(
                "code_verifier does not match the code_challenge — нэг хүсэлтийн verifier-ийг ашигла, 43–128 тэмдэгт.",
                "code_verifier does not match the code_challenge — use the same request's verifier, 43–128 characters.",
              ),
            ],
            [
              "invalid_grant",
              say(
                "authorization code already used · unknown or expired authorization code — шинээр authorize хий.",
                "authorization code already used · unknown or expired authorization code — start a new authorize.",
              ),
            ],
            [
              "invalid_client (401)",
              say(
                "client authentication failed — client_id/secret буруу, клиент идэвхгүй, эсвэл public клиент secret илгээсэн.",
                "client authentication failed — wrong client_id/secret, a disabled client, or a public client sending a secret.",
              ),
            ],
          ]}
        />
      </Section>

      <PageFoot
        docs={[
          { slug: "systems-developer", label: say("Хөгжүүлэгчийн портал", "Developer portal") },
          { slug: "identity", label: say("Танилт ба эрх", "Identity") },
        ]}
        next={{ href: "/dev/oidc", label: say("OAuth2 · OIDC лавлах", "OAuth2 · OIDC reference") }}
      />
    </PageBody>
  );
}
