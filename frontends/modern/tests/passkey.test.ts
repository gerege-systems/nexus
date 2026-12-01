/**
 * src/features/auth/passkey's manual path: a browser without parse*FromJSON / toJSON still
 * gets ArrayBuffers in and base64url out, in the shapes the server parses.
 */
import { afterEach, expect, test, vi } from "vitest";

import { getPasskey } from "@/features/auth/passkey";

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

afterEach(() => vi.unstubAllGlobals());

test("an assertion goes out as ArrayBuffers and comes back as base64url", async () => {
  vi.stubGlobal("PublicKeyCredential", function PublicKeyCredential() {});
  const get = vi.fn(async () => ({
    id: "AQI",
    rawId: bytes(1, 2),
    type: "public-key",
    response: {
      clientDataJSON: bytes(123, 125),
      authenticatorData: bytes(255, 254, 253),
      signature: bytes(48, 1),
      userHandle: bytes(117),
    },
  }));
  vi.stubGlobal("navigator", { credentials: { get } });

  const answer = await getPasskey({
    publicKey: { challenge: "-_8", rpId: "nexus.test", allowCredentials: [{ type: "public-key", id: "AQI" }] },
  });

  const sent = (get.mock.calls[0] as unknown as [{ publicKey: PublicKeyCredentialRequestOptions }])[0].publicKey;
  expect(new Uint8Array(sent.challenge as ArrayBuffer)).toEqual(new Uint8Array([251, 255]));
  expect(new Uint8Array(sent.allowCredentials![0].id as ArrayBuffer)).toEqual(new Uint8Array([1, 2]));
  expect(answer).toMatchObject({
    rawId: "AQI",
    response: { clientDataJSON: "e30", authenticatorData: "__79", signature: "MAE", userHandle: "dQ" },
  });
});
