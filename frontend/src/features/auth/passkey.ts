/**
 * Passkeys through the browser's own WebAuthn API — no library.
 *
 * The server (backend/internal/workspace/auth/passkey.go) speaks WebAuthn's
 * JSON form: binary fields as base64url. navigator.credentials wants
 * ArrayBuffers and answers with them, so the two helpers here convert at the
 * edges. Where the browser has the standard parse*FromJSON / toJSON it is
 * used; the manual path is for browsers that do not have them yet.
 */

type Json = Record<string, unknown>;

function fromB64url(value: string): ArrayBuffer {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return bytes.buffer;
}

function toB64url(buffer: ArrayBuffer | null | undefined): string | undefined {
  if (!buffer) return undefined;
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const decodeList = (list: unknown) => (Array.isArray(list) ? list.map((c: Json) => ({ ...c, id: fromB64url(String(c.id)) })) : undefined);

type PKC = typeof PublicKeyCredential & {
  parseCreationOptionsFromJSON?: (o: Json) => PublicKeyCredentialCreationOptions;
  parseRequestOptionsFromJSON?: (o: Json) => PublicKeyCredentialRequestOptions;
};

/** Whether this browser can use a passkey here at all. Not inside a frame: a
 *  cross-origin frame needs its parent's permission, which the embed hosts do
 *  not give. */
export function passkeysSupported(): boolean {
  return typeof window !== "undefined" && "PublicKeyCredential" in window && window.self === window.top;
}

function serialise(credential: PublicKeyCredential): Json {
  const own = (credential as PublicKeyCredential & { toJSON?: () => Json }).toJSON;
  if (typeof own === "function") return own.call(credential);
  const response = credential.response as AuthenticatorAttestationResponse & AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: toB64url(credential.rawId),
    type: credential.type,
    response: {
      clientDataJSON: toB64url(response.clientDataJSON),
      attestationObject: toB64url(response.attestationObject),
      authenticatorData: toB64url(response.authenticatorData),
      signature: toB64url(response.signature),
      userHandle: toB64url(response.userHandle),
    },
  };
}

/** Creates a passkey from the server's creation options ({publicKey: …}). */
export async function createPasskey(options: { publicKey: Json }): Promise<Json> {
  const pkc = PublicKeyCredential as PKC;
  const o = options.publicKey;
  const publicKey = pkc.parseCreationOptionsFromJSON
    ? pkc.parseCreationOptionsFromJSON(o)
    : ({
        ...o,
        challenge: fromB64url(String(o.challenge)),
        user: { ...(o.user as Json), id: fromB64url(String((o.user as Json).id)) },
        excludeCredentials: decodeList(o.excludeCredentials),
      } as unknown as PublicKeyCredentialCreationOptions);
  const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!credential) throw new Error("no passkey was created");
  return serialise(credential);
}

/** Asks the device for a passkey from the server's request options. */
export async function getPasskey(options: { publicKey: Json }): Promise<Json> {
  const pkc = PublicKeyCredential as PKC;
  const o = options.publicKey;
  const publicKey = pkc.parseRequestOptionsFromJSON
    ? pkc.parseRequestOptionsFromJSON(o)
    : ({
        ...o,
        challenge: fromB64url(String(o.challenge)),
        allowCredentials: decodeList(o.allowCredentials),
      } as unknown as PublicKeyCredentialRequestOptions);
  const credential = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!credential) throw new Error("no passkey was chosen");
  return serialise(credential);
}

/** True when the person closed the browser's passkey prompt themselves. */
export function passkeyCancelled(err: unknown): boolean {
  return err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "AbortError");
}
