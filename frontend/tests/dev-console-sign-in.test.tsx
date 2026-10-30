/**
 * /dev, seen by a stranger.
 *
 * The developer site shows a stranger its front door (DeveloperLanding); its
 * sign-in buttons call signIn(). On a deployment that is a client of an SSO
 * provider (developer.gerege.mn) that is the provider's flow; on one that is
 * its own identity (eidmongolia.mn) there is no provider and
 * /api/v1/auth/sso/start answers 404 — a visitor sent there was left reading
 * `{"error":"this deployment is not a client of an SSO provider"}`. signIn()
 * asks /auth/sso/config, as the login screen does, and only a federated
 * deployment goes to the provider.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { waitFor } from "@testing-library/react";

const stub = vi.hoisted(() => ({ ssoConfig: vi.fn(), assign: vi.fn() }));

vi.mock("@/shared/api", () => ({ api: { ssoConfig: stub.ssoConfig } }));

import { signIn } from "@/components/dev/DeveloperLanding";

const realLocation = window.location;

beforeEach(() => {
  stub.ssoConfig.mockReset();
  stub.assign.mockReset();
  vi.stubGlobal("location", { ...realLocation, assign: stub.assign });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a federated deployment sends the stranger to the provider's flow", async () => {
  stub.ssoConfig.mockResolvedValue({
    enabled: true,
    start_url: "https://developer.gerege.mn/api/v1/auth/sso/start",
    local_login: false,
    google: { enabled: false },
  });

  signIn("/dev/ca");

  await waitFor(() => expect(stub.assign).toHaveBeenCalledTimes(1));
  expect(stub.assign).toHaveBeenCalledWith("https://developer.gerege.mn/api/v1/auth/sso/start?next=%2Fdev%2Fca");
});

test("a deployment that is its own identity signs the stranger in on this host", async () => {
  stub.ssoConfig.mockResolvedValue({ enabled: false, local_login: true, google: { enabled: false } });

  signIn("/dev/ca");

  await waitFor(() => expect(stub.assign).toHaveBeenCalledTimes(1));
  expect(stub.assign).toHaveBeenCalledWith("/login?next=%2Fdev%2Fca");
});

test("when the config cannot be read the stranger still gets a door", async () => {
  stub.ssoConfig.mockRejectedValue(new Error("unreachable"));

  signIn("/dev/ca");

  await waitFor(() => expect(stub.assign).toHaveBeenCalledTimes(1));
  expect(stub.assign).toHaveBeenCalledWith("/login?next=%2Fdev%2Fca");
});
