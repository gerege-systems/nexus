/**
 * The consent screen an OAuth client sends somebody to.
 *
 * The page's whole job is to hand the untouched query back to the API with one
 * extra answer — yes or no — and follow wherever the API says. Anything it
 * added or dropped would be a grant the person did not read.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  getConsentPrompt: vi.fn(),
  decideConsent: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));
vi.mock("@/shell/language-switcher", () => ({ default: () => null }));

import ConsentPage from "@/app/(auth)/oauth/consent/page";

const QUERY = "client_id=warehouse&scope=openid%20profile&state=xyz";

const PROMPT = {
  client_id: "warehouse",
  client_name: "Агуулах",
  redirect_uri: "https://warehouse.example/callback",
  scopes: [{ name: "profile", description: "Your profile", description_mn: "Таны профайл", sensitive: false }],
  already_granted: [],
};

let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, search: `?${QUERY}`, assign });
  api.getConsentPrompt.mockResolvedValue(PROMPT);
});

test("allowing sends the query back approved and follows the API's redirect", async () => {
  api.decideConsent.mockResolvedValue({ redirect_to: "https://warehouse.example/callback?code=abc" });
  const person = userEvent.setup();
  render(<ConsentPage />);

  expect(api.getConsentPrompt).toHaveBeenCalledWith(QUERY);
  await person.click(await screen.findByRole("button", { name: "oauth.consent.allow" }));

  await waitFor(() => expect(api.decideConsent).toHaveBeenCalledWith(QUERY, true));
  await waitFor(() => expect(assign).toHaveBeenCalledWith("https://warehouse.example/callback?code=abc"));
});

test("denying sends the same query back refused and follows the API's redirect", async () => {
  api.decideConsent.mockResolvedValue({ redirect_to: "https://warehouse.example/callback?error=access_denied" });
  const person = userEvent.setup();
  render(<ConsentPage />);

  await person.click(await screen.findByRole("button", { name: "oauth.consent.deny" }));

  await waitFor(() => expect(api.decideConsent).toHaveBeenCalledWith(QUERY, false));
  await waitFor(() => expect(assign).toHaveBeenCalledWith("https://warehouse.example/callback?error=access_denied"));
});

test("a decision the API refuses is reported and navigates nowhere", async () => {
  api.decideConsent.mockRejectedValue(Object.assign(new Error("request expired"), { status: 409 }));
  const person = userEvent.setup();
  render(<ConsentPage />);

  await person.click(await screen.findByRole("button", { name: "oauth.consent.allow" }));

  expect((await screen.findByRole("alert")).textContent).toContain("base.error.conflict");
  expect(assign).not.toHaveBeenCalled();
  // Both answers are offered again.
  expect(screen.getByRole("button", { name: "oauth.consent.deny" })).not.toHaveProperty("disabled", true);
});

test("an unauthenticated visitor is sent to sign in and back, whatever the language says", async () => {
  // The sentence is translated — in Mongolian it names neither "sign in" nor
  // "login" — so only the status may decide.
  api.getConsentPrompt.mockRejectedValue(Object.assign(new Error("Нэвтрээгүй байна"), { status: 401 }));
  render(<ConsentPage />);

  await waitFor(() => expect(assign).toHaveBeenCalledWith(`/login?next=${encodeURIComponent(`/oauth/consent?${QUERY}`)}`));
});

test("a refused prompt that is not a 401 is shown, not redirected — even if it reads like one", async () => {
  api.getConsentPrompt.mockRejectedValue(Object.assign(new Error("login_required for this client"), { status: 400 }));
  render(<ConsentPage />);

  expect(await screen.findAllByText(/login_required for this client/)).not.toHaveLength(0);
  expect(assign).not.toHaveBeenCalled();
});

test("a client that registered itself is called unverified; one that did not, or an API that does not say, is not", async () => {
  api.getConsentPrompt.mockResolvedValue({ ...PROMPT, dynamically_registered: true });
  const first = render(<ConsentPage />);
  expect(await screen.findByText("oauth.consent.unverified")).toBeTruthy();
  expect(screen.getByText("oauth.consent.unverified_note")).toBeTruthy();
  first.unmount();

  // PROMPT has no such field: the answer of an API from before it.
  for (const prompt of [PROMPT, { ...PROMPT, dynamically_registered: false }]) {
    api.getConsentPrompt.mockResolvedValue(prompt);
    const view = render(<ConsentPage />);
    await screen.findByRole("button", { name: "oauth.consent.allow" });
    expect(screen.queryByText("oauth.consent.unverified")).toBeNull();
    view.unmount();
  }
});

test("switching account signs out, then sign-in returns to this exact request", async () => {
  api.getConsentPrompt.mockResolvedValue({ ...PROMPT, user_name: "Бат", user_email: "bat@example.mn" });
  api.logout.mockResolvedValue({ status: "ok" });
  const person = userEvent.setup();
  render(<ConsentPage />);

  // Who is granting is on screen before the answer is given.
  expect(await screen.findByText("bat@example.mn")).toBeTruthy();
  await person.click(screen.getByRole("button", { name: "oauth.consent.switch" }));

  await waitFor(() => expect(api.logout).toHaveBeenCalled());
  await waitFor(() => expect(assign).toHaveBeenCalledWith(`/login?next=${encodeURIComponent(`/oauth/consent?${QUERY}`)}`));
  expect(api.decideConsent).not.toHaveBeenCalled();
});
