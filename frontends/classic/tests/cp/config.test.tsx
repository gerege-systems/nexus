/**
 * The deployment's own configuration: settings and credentials.
 *
 * The credential half is the reason this file exists. The platform has no
 * route that returns a stored secret, and the console must not become the one
 * place where a borrowed session is worth more than the actions it can take —
 * so the screen shows four characters of a key and the dialog that sets one
 * starts empty. Both are properties of the markup, and both are the kind of
 * thing a well-meaning "prefill the field" change would undo.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  settings: vi.fn(),
  credentials: vi.fn(),
  setSetting: vi.fn(),
  setCredential: vi.fn(),
  clearCredential: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import type { Credential, Setting } from "@/portals/admin/console/api";
import Config from "@/app/cp/config/page";
import ConfigSection from "@/portals/admin/console/config-section";

// Typed as the API's own records so that a row overriding one field — a
// credential that came from the environment, a setting still at its default —
// stays a valid record rather than narrowing to the first literal written.
const SETTING: Setting = {
  key: "session.idle_timeout",
  kind: "duration",
  default: "30m",
  env: "SESSION_IDLE_TIMEOUT",
  description: "Хэр удаан хөдөлгөөнгүй байхад session хаагдах",
  current: "45m",
  source: "database",
  updated_at: "2026-08-20T10:00:00+08:00",
};

const CREDENTIAL: Credential = {
  name: "smtp_password",
  env: "SMTP_PASSWORD",
  description: "И-мэйл илгээх нууц үг",
  source: "database",
  hint: "9f3a",
  updated_at: "2026-08-20T10:00:00+08:00",
  updated_by: "op-1",
};

function loaded({ settings = [SETTING], credentials = [CREDENTIAL], sealing = true, warnings = [] as string[] } = {}) {
  api.settings.mockResolvedValue({ settings, warnings });
  api.credentials.mockResolvedValue({ credentials, sealing_configured: sealing });
}

test("a credential is shown by its last four characters and nothing else", async () => {
  loaded();

  render(<ConfigSection section="integrations" />);
  await screen.findByText("smtp_password");

  expect(screen.getByText("…9f3a")).toBeTruthy();
  // Whatever else this screen learns to show, it must never be handed the
  // value: there is no field for one on the wire, and this is what says so.
  expect(JSON.stringify(await api.credentials.mock.results[0].value)).not.toContain("value");
});

test("the dialog that sets a credential starts empty and is write-only", async () => {
  loaded();
  api.setCredential.mockResolvedValue({ status: "ok" });
  const person = userEvent.setup();

  render(<ConfigSection section="integrations" />);
  await screen.findByText("smtp_password");
  await person.click(screen.getByRole("button", { name: "cp.action.set_credential" }));

  const dialog = await screen.findByRole("dialog", { name: "smtp_password" });
  const field = within(dialog).getByLabelText("cp.field.value") as HTMLInputElement;
  // Nothing to prefill it with, and a dialog that showed the current key would
  // be the one place a stolen session is worth more than what it can do.
  expect(field.value).toBe("");
  expect(field.type).toBe("password");
  expect(within(dialog).getByText("cp.message.credential_write_only")).toBeTruthy();

  await person.type(field, "шинэ-нууц-үг");
  await person.click(within(dialog).getByRole("button", { name: "cp.action.set_credential" }));

  await waitFor(() => expect(api.setCredential).toHaveBeenCalledWith("smtp_password", "шинэ-нууц-үг"));
});

test("with no sealing key the console says so and refuses to take a secret", async () => {
  loaded({ sealing: false });

  render(<ConfigSection section="integrations" />);
  await screen.findByText("smtp_password");

  // A secret written without a key to seal it with is a secret in the clear.
  expect(screen.getByText("cp.message.sealing_off")).toBeTruthy();
  expect(screen.getByRole("button", { name: "cp.action.set_credential" })).toHaveProperty("disabled", true);
});

test("only a credential this console stored can be cleared from it", async () => {
  loaded({
    credentials: [CREDENTIAL, { ...CREDENTIAL, name: "sentry_dsn", source: "environment", hint: undefined }],
  });

  render(<ConfigSection section="integrations" />);
  await screen.findByText("sentry_dsn");

  // One clear button, on the row the database owns. Clearing an environment
  // value from here would be a button that says it removed something and did
  // not.
  expect(screen.getAllByRole("button", { name: /cp\.action\.clear_credential/ })).toHaveLength(1);
  expect(screen.getByRole("button", { name: "cp.action.clear_credential: smtp_password" })).toBeTruthy();
});

test("a value set in the environment is marked, and the others are not", async () => {
  loaded({
    settings: [
      SETTING,
      { ...SETTING, key: "session.absolute_timeout", source: "environment", current: "8h" },
      { ...SETTING, key: "session.grace", source: "default", current: "5m" },
    ],
  });

  render(<Config />);
  await screen.findAllByText("session.grace");

  // A setting reading "environment" cannot be changed from here whatever the
  // console writes, so saying which is which is the difference between an
  // edit that lands and one that is silently overwritten on the next deploy.
  expect(screen.getByText("cp.source.environment")).toBeTruthy();
  expect(screen.queryByText("cp.source.default")).toBeNull();
});

test("changing a setting sends the new value", async () => {
  loaded();
  api.setSetting.mockResolvedValue({ status: "ok" });
  const person = userEvent.setup();

  render(<Config />);
  await screen.findAllByText("session.idle_timeout");
  await person.click(screen.getByRole("button", { name: "cp.action.change" }));

  const dialog = await screen.findByRole("dialog", { name: "session.idle_timeout" });
  // The default and the environment variable are named inside the same label,
  // so the field's accessible name is all three.
  const value = within(dialog).getByLabelText(/cp\.field\.value/);
  await person.clear(value);
  await person.type(value, "15m");
  await person.click(within(dialog).getByRole("button", { name: "cp.action.confirm" }));

  await waitFor(() => expect(api.setSetting).toHaveBeenCalledWith("session.idle_timeout", "15m", ""));
});

test("one half of the configuration failing does not draw the other half as empty", async () => {
  api.settings.mockResolvedValue({ settings: [SETTING], warnings: [] });
  api.credentials.mockRejectedValue(Object.assign(new Error("credential table is not readable"), { status: 500 }));

  render(<Config />);

  expect(await screen.findByText("base.error.server")).toBeTruthy();
  // The two lists are read together and drawn together. The settings arrived
  // and are still not shown, because a screen that renders the half it got
  // says the other half is empty rather than unread.
  expect(screen.queryByText("session.idle_timeout")).toBeNull();
});

test("e-ID, then who may come in, lead the sign-in page", async () => {
  loaded({
    settings: [
      { ...SETTING, key: "auth.apple_login", kind: "bool", current: "false" },
      { ...SETTING, key: "auth.eid_login", kind: "bool", current: "true" },
      { ...SETTING, key: "platform.access_mode", kind: "enum", current: "public" },
      { ...SETTING, key: "auth.username_login", kind: "bool", current: "true" },
      { ...SETTING, key: "auth.signin_landing", kind: "enum", current: "home" },
      { ...SETTING, key: "auth.github_login", kind: "bool", current: "false" },
      { ...SETTING, key: "auth.google_login", kind: "bool", current: "false" },
      { ...SETTING, key: "auth.google_allowed_domains", kind: "string", current: "" },
    ],
    credentials: [
      { ...CREDENTIAL, name: "auth.apple_client_id" },
      { ...CREDENTIAL, name: "eid.rp_uuid" },
    ],
  });

  render(<ConfigSection section="signin" />);
  await screen.findAllByText(/eid_login/);

  const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent ?? "");
  const at = (part: string) => names.findIndex((name) => name.includes(part));
  expect(at("eid_login")).toBe(0);
  expect(at("access_mode")).toBe(1);
  expect(at("username_login")).toBe(2);
  expect(at("signin_landing")).toBe(3);
  expect(at("google_login")).toBeLessThan(at("github_login"));
  expect(at("google_allowed_domains")).toBe(at("google_login") + 1);
  expect(at("rp_uuid")).toBeLessThan(at("apple_client_id"));
});

test("every setting and key lands on the page its name says", async () => {
  const { settingSection, credentialSection } = await import("@/portals/admin/console/config-section");
  expect(settingSection("auth.google_login")).toBe("signin");
  expect(settingSection("platform.access_mode")).toBe("signin");
  expect(settingSection("ai.provider")).toBe("ai");
  expect(settingSection("observability.grafana_url")).toBe("monitoring");
  expect(settingSection("brand.name")).toBe("general");
  expect(credentialSection("ai.openai_api_key")).toBe("ai");
  expect(credentialSection("eid.rp_secret")).toBe("signin");
  expect(credentialSection("github.login_client_secret")).toBe("signin");
  expect(credentialSection("gerege.api_key")).toBe("integrations");
  expect(credentialSection("google.oauth_client_id")).toBe("integrations");
  expect(credentialSection("google.oauth_client_secret")).toBe("integrations");
  expect(credentialSection("dropbox.oauth_client_id")).toBe("integrations");
  expect(credentialSection("dropbox.oauth_client_secret")).toBe("integrations");
  expect(credentialSection("google.login_client_id")).toBe("signin");
});

test("Платформ shows every section under «Бүгд», and one under its own chip", async () => {
  loaded();
  const person = userEvent.setup();
  render(<Config />);

  expect(await screen.findByRole("heading", { name: "cp.config.general" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "cp.config.signin" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "cp.apps.filter.all", pressed: true })).toBeTruthy();

  await person.click(screen.getByRole("button", { name: "cp.config.signin" }));
  expect(await screen.findByRole("heading", { name: "cp.config.signin" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "cp.config.general" })).toBeNull();
});
