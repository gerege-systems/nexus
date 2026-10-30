/**
 * The username/password sign-in on /login.
 *
 * Which ways in the card offers is the console's (auth.eid_login,
 * auth.username_login): eID alone by default; with the username method on, the
 * username and password are the card and eID is a button under it. Once the form is open the rules asserted
 * here are the ones that matter: one request at a time, a failure that says
 * something, and a return address that can only ever be a page of this site.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const api = vi.hoisted(() => ({
  ssoConfig: vi.fn(),
  login: vi.fn(),
  loginSecondFactor: vi.fn(),
  oauthClientInfo: vi.fn(async () => ({ client_name: "" })),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: router.push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/shared/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api")>()),
  api,
}));
// eID sign-in has its own tests (eid-callback, dev-console-sign-in); here it is scenery.
vi.mock("@/features/auth/eid-login", () => ({ default: () => null }));
vi.mock("@/shell/language-switcher", () => ({ default: () => null }));
// The eID button is the eID login widget (public/eid-login.js), which a page
// loads as a script; here it is a stand-in.
vi.mock("@/features/auth/eid-widget", () => ({
  default: () => <button type="button">auth.signin.eid</button>,
}));

import LoginPage from "@/app/(auth)/login/page";

const BOTH = { enabled: false, local_login: true, google: { enabled: false }, eid_login: true, username_login: true };

beforeEach(() => {
  api.ssoConfig.mockResolvedValue(BOTH);
});

async function openForm(search = "") {
  window.history.replaceState(null, "", `/login${search}`);
  const person = userEvent.setup();
  render(<LoginPage />);
  await person.type(await screen.findByLabelText(/auth\.field\.login/), "admin@example.test");
  await person.type(screen.getByLabelText(/auth\.field\.password/), "correct-horse");
  return person;
}

const submit = () => screen.getByRole("button", { name: /auth\.action\.sign_in_password/ });

/** A library Button signals busy with aria-disabled/aria-busy; a native one with disabled. */
function isBusy(button: HTMLElement) {
  return (
    (button as HTMLButtonElement).disabled ||
    button.getAttribute("aria-disabled") === "true" ||
    button.getAttribute("aria-busy") === "true"
  );
}

test("by default the card offers eID alone: one eID button, no password form", async () => {
  // An API that predates the settings says nothing about them — eID only, and
  // the eID Mongolia button is the card.
  api.ssoConfig.mockResolvedValue({ enabled: false, local_login: true, google: { enabled: false } });
  render(<LoginPage />);

  expect(await screen.findByRole("button", { name: /auth\.signin\.eid/ })).toBeTruthy();
  expect(screen.queryByLabelText(/auth\.field\.login/)).toBeNull();
});

test("with both on, the password form is the card and eID is a button under it", async () => {
  render(<LoginPage />);

  expect(await screen.findByLabelText(/auth\.field\.login/)).toBeTruthy();
  expect(screen.getByRole("button", { name: /auth\.signin\.eid/ })).toBeTruthy();
});

test("with only the username method on, the form stands alone", async () => {
  api.ssoConfig.mockResolvedValue({ ...BOTH, eid_login: false });
  render(<LoginPage />);

  expect(await screen.findByLabelText(/auth\.field\.login/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /auth\.signin\.eid/ })).toBeNull();
});

test("the button is held while the request is out, and a second press sends nothing", async () => {
  let finish: (value: unknown) => void = () => {};
  api.login.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const person = await openForm();

  await person.click(submit());
  await waitFor(() => expect(isBusy(submit())).toBe(true));
  await person.click(submit());

  expect(api.login).toHaveBeenCalledTimes(1);
  expect(api.login).toHaveBeenCalledWith("admin@example.test", "correct-horse");
  finish({ expires_at: "", user: {} });
  await waitFor(() => expect(router.push).toHaveBeenCalled());
});

test("a refused password says so in the dictionary's words, and frees the button", async () => {
  // The API's own sentence is English whatever the reader's language, so it is
  // never shown: a 401 is the wrong password, said by the sign-in dictionary.
  api.login.mockRejectedValue(Object.assign(new Error("invalid email or password"), { status: 401 }));
  const person = await openForm();

  await person.click(submit());

  expect(await screen.findAllByText("auth.message.error_password")).not.toHaveLength(0);
  expect(screen.queryByText("invalid email or password")).toBeNull();
  expect(isBusy(submit())).toBe(false);
  expect(router.push).not.toHaveBeenCalled();
});

test("too many attempts is said as such, not as a wrong password", async () => {
  api.login.mockRejectedValue(Object.assign(new Error("too many requests"), { status: 429 }));
  const person = await openForm();

  await person.click(submit());

  expect(await screen.findAllByText("base.error.rate_limited")).not.toHaveLength(0);
  expect(screen.queryByText("too many requests")).toBeNull();
});

test("a failure with nothing to say falls back to the dictionary's sentence", async () => {
  api.login.mockRejectedValue(new Error(""));
  const person = await openForm();

  await person.click(submit());

  expect(await screen.findAllByText("auth.message.error_password")).not.toHaveLength(0);
});

test("a signed-in person is taken to the page they came from", async () => {
  api.login.mockResolvedValue({ expires_at: "", user: {} });
  const person = await openForm(`?next=${encodeURIComponent("/documents?tab=inbox")}`);

  await person.click(submit());

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/documents?tab=inbox"));
});

test("a return address on another site is ignored for the profile", async () => {
  api.login.mockResolvedValue({ expires_at: "", user: {} });
  const person = await openForm(`?next=${encodeURIComponent("//evil.example/steal")}`);

  await person.click(submit());

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/account/dashboard"));
});

test("a switched-off sign-in method is said as such, not as a missing permission", async () => {
  api.login.mockRejectedValue(
    Object.assign(new Error("this way of signing in is switched off on this deployment"), {
      status: 403,
      code: "sign_in_method_disabled",
    }),
  );
  const person = await openForm();

  await person.click(submit());

  expect(await screen.findAllByText("auth.message.sign_in_method_disabled")).not.toHaveLength(0);
  expect(screen.queryByText("base.error.forbidden")).toBeNull();
  expect(screen.queryByText(/switched off on this deployment/)).toBeNull();
});

test("the form fields are bounded", async () => {
  await openForm();
  expect(screen.getByLabelText(/auth\.field\.login/).getAttribute("maxlength")).toBe("320");
  expect(screen.getByLabelText(/auth\.field\.password/).getAttribute("maxlength")).toBe("1024");
});

// An account with a second factor: the right password opens a code step on
// the same card instead of a session, and the code finishes the sign-in.
test("a right password on an account with a second factor asks for the code", async () => {
  api.login.mockResolvedValueOnce({ second_factor_required: true, challenge: "ch-1", expires_at: "" });
  api.loginSecondFactor.mockResolvedValueOnce({ expires_at: "", user: {} });
  const person = await openForm();
  await person.click(submit());

  const field = await screen.findByLabelText(/auth\.field\.code/);
  expect(router.push).not.toHaveBeenCalled();
  await person.type(field, "123456");
  await person.click(screen.getByRole("button", { name: /auth\.action\.verify/ }));

  await waitFor(() => expect(api.loginSecondFactor).toHaveBeenCalledWith("ch-1", "123456"));
  await waitFor(() => expect(router.push).toHaveBeenCalled());
});
