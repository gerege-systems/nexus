"use client";

/**
 * «OAuth2 · OIDC» (/dev/oidc): the provider's reference — discovery, the
 * endpoints, grants, tokens and their lifetimes, id_token claims, scopes,
 * client types, signing keys and logout. Read off
 * internal/workspace/ssoprovider (discovery.go, scopes.go, token.go, claims.go,
 * signing_keys.go, logout.go); change this page when they change.
 */

import { useSay } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import { Code, Facts, PageBody, PageFoot, PageHead, Section } from "@/features/dev/developer-site";

const discovery = `curl <issuer>/.well-known/openid-configuration

{
  "issuer": "<issuer>",
  "authorization_endpoint": "<issuer>/oauth2/auth",
  "token_endpoint": "<issuer>/oauth2/token",
  "userinfo_endpoint": "<issuer>/oauth2/userinfo",
  "jwks_uri": "<issuer>/.well-known/jwks.json",
  "introspection_endpoint": "<issuer>/oauth2/introspect",
  "revocation_endpoint": "<issuer>/oauth2/revoke",
  "end_session_endpoint": "<issuer>/oauth2/logout",
  "registration_endpoint": "<issuer>/oauth2/register",
  "response_types_supported": ["code"],
  "response_modes_supported": ["query"],
  "grant_types_supported": ["authorization_code", "refresh_token", "client_credentials"],
  "code_challenge_methods_supported": ["S256"],
  "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post", "none"],
  "subject_types_supported": ["public"],
  "id_token_signing_alg_values_supported": ["RS256"],
  "scopes_supported": ["openid", "profile", "email", "phone", "offline_access",
                       "roles", "erp.read", "nexus.send", "erp.write"],
  "claims_supported": ["iss", "sub", "aud", "exp", "iat", "nonce", "auth_time",
                       "email", "email_verified", "name", "tenant_id", "tenant_slug",
                       "ge_id", "phone_number", "phone_number_verified"]
}`;

const idToken = `// header
{ "alg": "RS256", "typ": "JWT", "kid": "…" }

// payload — scope "openid profile email"
{
  "iss": "<issuer>",
  "sub": "8d3e…-…",          // the user's id
  "aud": "app_myshop_k3j9x2qa",
  "iat": 1763539200,
  "exp": 1763542800,         // iat + 1 hour
  "auth_time": 1763539100,
  "nonce": "n-0S6_WzA2Mj",
  "tenant_id": "1b7a…-…",
  "tenant_slug": "myshop",
  "name": "Бат Дорж",
  "email": "bat@example.mn",
  "email_verified": true
}`;

const refresh = `curl -X POST <issuer>/oauth2/token \\
  -u "app_myshop_k3j9x2qa:sec_…" \\
  -d grant_type=refresh_token \\
  -d refresh_token=grt_…
# → a new access_token and a new refresh_token; the old one is retired`;

const machine = `curl -X POST <issuer>/oauth2/token \\
  -u "app_myshop_k3j9x2qa:sec_…" \\
  -d grant_type=client_credentials \\
  -d scope=erp.read
# → access_token only: no id_token, no refresh_token`;

const logout = `GET <issuer>/oauth2/logout
  ?id_token_hint=eyJhbGciOiJSUzI1NiIs…
  &post_logout_redirect_uri=https%3A%2F%2Fapp.example.mn%2F
  &state=xyz`;

export default function DevGuideOidc() {
  const say = useSay();
  const brand = useBrand();

  return (
    <PageBody>
      <PageHead
        eyebrow={say("Лавлах", "Reference")}
        title={
          <>
            <span>OAuth2 · OIDC</span> {say("лавлах", "reference")}
          </>
        }
        lead={say(
          `${brand.name} бол OAuth2 authorization server ба OpenID Connect provider. Зарласан бүхэн нь хэрэгжсэн — discovery баримт л үнэний эх сурвалж.`,
          `${brand.name} is an OAuth2 authorization server and OpenID Connect provider. Everything it advertises is implemented — the discovery document is the source of truth.`,
        )}
      />

      <Section
        id="discovery"
        eyebrow="Discovery"
        title={say("Discovery ба endpoint-ууд", "Discovery and endpoints")}
        lead={say(
          "Library-даа issuer-ийг л өг — үлдсэнийг /.well-known/openid-configuration-оос уншина. Оператор динамик бүртгэлийг хаасан бол registration_endpoint гарахгүй.",
          "Give your library the issuer — it reads the rest from /.well-known/openid-configuration. registration_endpoint is left out while the operator has closed dynamic registration.",
        )}
      >
        <Code label="GET /.well-known/openid-configuration" code={discovery} />
        <div className="mt-4">
          <Facts
            rows={[
              [
                "GET /oauth2/auth",
                say(
                  "Authorization endpoint — хөтчийн хаяг; session cookie уншиж redirect хийнэ.",
                  "Authorization endpoint — a browser destination; reads the session cookie, answers with redirects.",
                ),
              ],
              [
                "POST /oauth2/token",
                say("Token endpoint — application/x-www-form-urlencoded.", "Token endpoint — application/x-www-form-urlencoded."),
              ],
              [
                "GET|POST /oauth2/userinfo",
                say("Bearer access token, openid scope шаардлагатай.", "Bearer access token; needs the openid scope."),
              ],
              [
                "GET /.well-known/jwks.json",
                say(
                  "id_token-ийн нийтийн түлхүүрүүд, Cache-Control: max-age=300.",
                  "The id_token public keys, Cache-Control: max-age=300.",
                ),
              ],
              [
                "POST /oauth2/introspect",
                say(
                  'RFC 7662. Клиентээ баталгаажуулна; өөрийн эсвэл нэг байгууллагын клиентийн token-ийг л шалгана, бусад нь {"active": false}.',
                  "RFC 7662. Authenticates the caller; answers for its own tokens or its organisation's confidential clients', {\"active\": false} otherwise.",
                ),
              ],
              [
                "POST /oauth2/revoke",
                say(
                  "RFC 7009. Refresh token цуцлахад бүх гэр бүл нь цуцлагдана. Клиент баталгаажсан бол үл мэдэгдэх token-д ч 200.",
                  "RFC 7009. Revoking a refresh token revokes its whole family. 200 for any authenticated client, even for an unknown token.",
                ),
              ],
              ["GET|POST /oauth2/logout", say("RP-initiated logout (доор).", "RP-initiated logout (below).")],
              [
                "POST /oauth2/register",
                say(
                  "Динамик бүртгэл — AI туслахуудад зориулсан, тусдаа хязгаартай.",
                  "Dynamic registration — for AI assistants, with a budget of its own.",
                ),
              ],
            ]}
          />
        </div>
      </Section>

      <Section
        id="flows"
        eyebrow={say("Урсгал", "Flows")}
        title={say("Grant, response type, PKCE", "Grants, response types, PKCE")}
        lead={say(
          "Implicit ба hybrid урсгал байхгүй: зөвхөн response_type=code, response_mode=query.",
          "No implicit or hybrid flow: response_type=code and response_mode=query only.",
        )}
      >
        <Facts
          rows={[
            [
              "authorization_code",
              say(
                "Хүн нэвтрэх. PKCE бүх клиентэд заавал — code_challenge_method=S256 л (plain татгалзана), code_verifier 43–128 тэмдэгт.",
                "A person signing in. PKCE required for every client — code_challenge_method=S256 only (plain refused), code_verifier 43–128 characters.",
              ),
            ],
            [
              "refresh_token",
              say(
                "Ашиглах бүрд эргэнэ (rotation). Цуцлагдсан token дахин ирвэл бүх гэр бүл цуцлагдана. scope-оо нарийсгаж болно, өргөсгөж болохгүй.",
                "Rotates on every use. A revoked token presented again revokes the whole family. May narrow the scope, never widen it.",
              ),
            ],
            [
              "client_credentials",
              say(
                "Машин хооронд, зөвхөн confidential клиент. openid, offline_access хасагдана — id_token, refresh_token ирэхгүй.",
                "Machine to machine, confidential clients only. openid and offline_access are dropped — no id_token, no refresh_token.",
              ),
            ],
            [
              "prompt",
              say(
                "none → login_required / consent_required; consent → зөвшөөрлийг дахин асууна.",
                "none → login_required / consent_required; consent → asks for consent again.",
              ),
            ],
          ]}
        />
        <div className="mt-4 grid gap-3.5 lg:grid-cols-2">
          <Code label="refresh_token" code={refresh} />
          <Code label="client_credentials" code={machine} />
        </div>
      </Section>

      <Section
        id="tokens"
        eyebrow="Tokens"
        title={say("Token ба хугацаа", "Tokens and lifetimes")}
        lead={say(
          "Access token opaque — задлах гэж бүү оролд, introspect эсвэл userinfo ашигла. id_token л JWT.",
          "Access tokens are opaque — don't parse them; use introspect or userinfo. Only the id_token is a JWT.",
        )}
      >
        <Facts
          rows={[
            [
              say("Authorization code", "Authorization code"),
              say(
                "5 минут, нэг удаа. Дахин ашиглавал түүгээр гаргасан token-ууд цуцлагдана.",
                "5 minutes, single use. A replay revokes the tokens issued from it.",
              ),
            ],
            ["access_token (gat_…)", say("1 цаг (expires_in: 3600).", "1 hour (expires_in: 3600).")],
            ["id_token", say("1 цаг, RS256 JWT.", "1 hour, RS256 JWT.")],
            [
              "refresh_token (grt_…)",
              say(
                "30 хоног. offline_access scope ба refresh_token grant хоёулаа байхад л.",
                "30 days. Only with both the offline_access scope and the refresh_token grant.",
              ),
            ],
          ]}
        />
      </Section>

      <Section
        id="claims"
        eyebrow="Claims"
        title={say("id_token ба userinfo-ийн claim", "id_token and userinfo claims")}
        lead={say(
          "userinfo ижил claim буцаана (iss, aud, iat, exp, nonce, auth_time-гүй). aud нь client_id-тэй тэнцүү эсэхийг заавал шалга.",
          "userinfo returns the same claims (without iss, aud, iat, exp, nonce, auth_time). Always check that aud equals your client_id.",
        )}
      >
        <Code label="id_token" code={idToken} />
        <div className="mt-4">
          <Facts
            rows={[
              [
                "iss, sub, aud, iat, exp, tenant_id",
                say(
                  "Үргэлж. sub — хэрэглэгчийн id, tenant_id — нэвтэрсэн байгууллага.",
                  "Always. sub is the user's id, tenant_id the organisation signed into.",
                ),
              ],
              ["tenant_slug", say("Байгууллагын slug, олдвол.", "The organisation's slug, when it resolves.")],
              ["auth_time", say("Хэрэглэгч хэзээ нэвтэрсэн, мэдэгдэж байвал.", "When the user authenticated, when known.")],
              ["nonce", say("Authorize-д илгээсэн бол (зөвхөн id_token).", "When sent to authorize (id_token only).")],
              ["email, email_verified", say("email scope.", "email scope.")],
              ["name", say("profile scope.", "profile scope.")],
              [
                "ge_id",
                say(
                  "e-ID-ээр нэвтэрсэн иргэний регистрийн дугаар — email эсвэл profile scope-той.",
                  "The citizen's number in the register, for an e-ID account — with the email or profile scope.",
                ),
              ],
              [
                "phone_number, phone_number_verified",
                say(
                  "phone scope, дугаартай бол. phone_number_verified одоогоор үргэлж false.",
                  "phone scope, when a number is on file. phone_number_verified is always false for now.",
                ),
              ],
              [
                "roles, platform_admin",
                say(
                  "roles scope. platform_admin — үндсэн байгууллагын админ эсэх.",
                  "roles scope. platform_admin — whether the person administers the root organisation.",
                ),
              ],
            ]}
          />
        </div>
      </Section>

      <Section
        id="scopes"
        eyebrow="Scopes"
        title={say("Scope-ууд", "Scopes")}
        lead={say(
          "Клиент зөвхөн бүртгэсэн scope-оо асууж болно. «Мэдрэмтгий» scope-ийг зөвшөөрлийн дэлгэц тусгайлан тэмдэглэнэ.",
          "A client may ask only for scopes it registered. Sensitive scopes are called out on the consent screen.",
        )}
      >
        <Facts
          rows={[
            [
              "openid",
              say(
                "Таныг нэвтрүүлж, хэн болохыг баталгаажуулна. id_token, userinfo-д заавал.",
                "Sign the user in and confirm who they are. Required for the id_token and userinfo.",
              ),
            ],
            ["profile", say("Нэр, бүртгэлийн мэдээлэл → name (+ ge_id).", "Name and account details → name (+ ge_id).")],
            ["email", say("И-мэйл хаяг → email, email_verified (+ ge_id).", "Email address → email, email_verified (+ ge_id).")],
            ["phone", say("Утасны дугаар → phone_number.", "Phone number → phone_number.")],
            ["offline_access", say("Байнгын холболт → refresh_token.", "Stay signed in → a refresh_token.")],
            [
              "roles",
              say(
                "Мэдрэмтгий. Байгууллага дахь эрх → roles, platform_admin.",
                "Sensitive. Roles in the organisation → roles, platform_admin.",
              ),
            ],
            ["erp.read", say("Мэдрэмтгий. Байгууллагын ERP өгөгдөл унших.", "Sensitive. Read the organisation's ERP data.")],
            ["erp.write", say("Мэдрэмтгий. ERP өгөгдөл үүсгэх, өөрчлөх.", "Sensitive. Create and change ERP data.")],
            ["nexus.send", say("Хэрэглэгчийн Nexus руу зүйл илгээх.", "Send things into the user's Nexus.")],
          ]}
        />
      </Section>

      <Section
        id="clients"
        eyebrow={say("Клиент ба түлхүүр", "Clients and keys")}
        title={say("Клиентийн төрөл, гарын үсгийн түлхүүр, гарах", "Client types, signing keys, logout")}
      >
        <Facts
          rows={[
            [
              "confidential",
              say(
                "Сервертэй апп. client_secret (sec_…) — client_secret_basic эсвэл client_secret_post. Secret зөвхөн үүсгэх/солих хариунд нэг удаа ирнэ.",
                "An app with a server. client_secret (sec_…) — client_secret_basic or client_secret_post. The secret appears once, in the create/rotate response.",
              ),
            ],
            [
              "public",
              say(
                "Мобайл, SPA. Secret-гүй (auth method none), PKCE орлоно. client_credentials-гүй; custom scheme буцах хаяг зөвшөөрнө.",
                "Mobile, SPA. No secret (auth method none); PKCE stands in. No client_credentials; custom-scheme redirect URIs allowed.",
              ),
            ],
            [say("Төрөл солих", "Changing type"), say("Бүртгэсний дараа солигдохгүй.", "Fixed after registration.")],
            [
              say("Гарын үсгийн түлхүүр", "Signing keys"),
              say(
                "RS256, kid-тэй. Идэвхтэй нэг түлхүүр; эргүүлэхэд хуучин нь JWKS-д ~1 цаг 15 минут (token-ийн хугацаа + кэш) үлдэнэ. Түлхүүрийг kid-ээр нь JWKS-ээс ав — бүү бэхэл.",
                "RS256 with a kid. One active key; on rotation the old one stays in the JWKS ~1 h 15 min (token lifetime + caches). Fetch keys from the JWKS by kid — don't pin one.",
              ),
            ],
            [
              say("Түлхүүрүүдийг харах", "See the keys"),
              say(
                "/dev/apps/signing-keys — kid, алгоритм, идэвхтэй/тэтгэвэрт.",
                "/dev/apps/signing-keys — kid, algorithm, active/retired.",
              ),
            ],
          ]}
        />
        <div className="mt-4">
          <Code label="RP-initiated logout" code={logout} />
        </div>
        <p className="mt-3 max-w-[760px] text-sm leading-relaxed text-subtle">
          {say(
            "post_logout_redirect_uri нь клиентийн бүртгэлтэй (/dev/apps/redirects) хаягтай яг таарах ёстой, state буцаж ирнэ. Хүчинтэй id_token_hint (хугацаа нь дууссанаас 24 цагийн дотор, тэр хэрэглэгчийн session) байвал session шууд дуусна; үгүй бол хэрэглэгчээс баталгаажуулалт асууна.",
            "post_logout_redirect_uri must exactly match one the client registered (/dev/apps/redirects); state is passed back. With a valid id_token_hint (expired at most 24 h ago, for the session's own user) the session ends at once; without one the user is asked to confirm.",
          )}
        </p>
      </Section>

      <PageFoot
        docs={[
          { slug: "identity", label: say("Танилт ба эрх", "Identity") },
          { slug: "systems-developer", label: say("Хөгжүүлэгчийн портал", "Developer portal") },
          { slug: "systems-eid", label: brand.eid.name },
        ]}
        next={{ href: "/dev/eid", label: brand.eid.name }}
      />
    </PageBody>
  );
}
