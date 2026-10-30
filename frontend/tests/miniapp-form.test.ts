// @vitest-environment node
/**
 * The developer console's rules (src/features/miniapp/form.ts), held to the
 * module's (modules/miniapp/model.go, http.go) without rendering anything.
 */
import { describe, expect, test } from "vitest";
import { APP, refusal } from "./helpers/miniapp";
import {
  checklist,
  describeMiniappError,
  issuesOf,
  manifestLocation,
  manifestTemplate,
  originOf,
  toLines,
  toPatch,
  toValues,
  touchesSensitive,
  validateRegister,
  validateSettings,
} from "@/features/miniapp/form";
import { pendingConsent } from "@/features/miniapp/person/launch";

const t = (key: string, vars?: Record<string, string | number>) => (vars ? `${key} ${JSON.stringify(vars)}` : key);

describe("toPatch", () => {
  test("an untouched form sends nothing", () => {
    expect(toPatch(APP, toValues(APP))).toEqual({});
  });

  test("only what changed is sent — an approved app renaming itself does not resend its entry URL", () => {
    // The server reads "touches what review approved" from which keys are in
    // the body, so a full-form PATCH from an approved app is a 409.
    const approved = { ...APP, review_status: "approved" as const, status: "active" as const };
    const values = { ...toValues(approved), name: "  Шинэ нэр " };
    const patch = toPatch(approved, values);
    expect(patch).toEqual({ name: "Шинэ нэр" });
    expect(touchesSensitive(patch)).toBe(false);
  });

  test("lists compare by content, colours by case, and an emptied link is null", () => {
    const base = { ...APP, privacy_url: "https://shop.example.mn/privacy" };
    const values = {
      ...toValues(base),
      accent_color: "#0b0b0f",
      allowed_origins: "https://shop.example.mn/\nhttps://cdn.example.mn",
      scopes: ["profile.email", "profile.basic"],
      privacy_url: "  ",
    };
    expect(toPatch(base, values)).toEqual({
      allowed_origins: ["https://shop.example.mn", "https://cdn.example.mn"],
      scopes: ["profile.email", "profile.basic"],
      privacy_url: null,
    });
    expect(touchesSensitive(toPatch(base, values))).toBe(true);
  });

  test("the same scopes in another order are not a change", () => {
    const base = { ...APP, scopes: ["profile.basic", "profile.email"] };
    expect(toPatch(base, { ...toValues(base), scopes: ["profile.email", "profile.basic"] })).toEqual({});
  });
});

describe("validateSettings", () => {
  test("the registered app passes", () => {
    expect(validateSettings(toValues(APP))).toEqual({});
  });

  test("the two-field rules: the entry's origin must be listed, and the manifest must live on it", () => {
    const errors = validateSettings({
      ...toValues(APP),
      allowed_origins: "https://other.example.mn",
      manifest_url: "https://other.example.mn/.well-known/gerege-miniapp.json",
    });
    expect(errors.allowed_origins).toBe("miniapp.error.entry_origin");
    expect(errors.manifest_url).toBe("miniapp.error.manifest_url");
  });

  test("origins are bare and one to three; profile.basic and a channel are required", () => {
    expect(validateSettings({ ...toValues(APP), allowed_origins: "https://shop.example.mn/path" }).allowed_origins).toBe(
      "miniapp.error.origin_shape",
    );
    expect(
      validateSettings({ ...toValues(APP), allowed_origins: "https://a.mn\nhttps://b.mn\nhttps://c.mn\nhttps://d.mn" }).allowed_origins,
    ).toBe("miniapp.error.origins_count");
    expect(validateSettings({ ...toValues(APP), scopes: ["profile.email"] }).scopes).toBe("miniapp.error.scopes");
    expect(validateSettings({ ...toValues(APP), channels: [] }).channels).toBe("miniapp.error.channels");
  });

  test("support takes mailto:, the colour is #RRGGBB, http is only for loopback", () => {
    expect(validateSettings({ ...toValues(APP), support_url: "mailto:help@shop.example.mn" }).support_url).toBeUndefined();
    expect(validateSettings({ ...toValues(APP), accent_color: "red" }).accent_color).toBe("miniapp.error.color");
    expect(validateSettings({ ...toValues(APP), privacy_url: "http://shop.example.mn/privacy" }).privacy_url).toBe("miniapp.error.url");
    expect(originOf("http://localhost:5173/app")).toBe("http://localhost:5173");
    expect(originOf("http://shop.example.mn/")).toBeNull();
  });
});

test("register: slug shape, a name and an https entry", () => {
  expect(validateRegister({ slug: "my-shop", name: "Shop", entry_url: "https://shop.example.mn", developer_email: "" })).toEqual({});
  expect(validateRegister({ slug: "My Shop", name: "", entry_url: "ftp://x", developer_email: "nope" })).toEqual({
    slug: "miniapp.error.slug",
    name: "miniapp.error.name",
    entry_url: "miniapp.error.url",
    developer_email: "miniapp.error.email",
  });
});

test("toLines drops blanks, duplicates and trailing slashes", () => {
  expect(toLines("https://a.mn/\n\n https://a.mn , https://b.mn")).toEqual(["https://a.mn", "https://b.mn"]);
});

test("the checklist is submitIssues, plus a webhook only when the app takes payments", () => {
  expect(checklist(APP).map((item) => [item.key, item.ok])).toEqual([
    ["manifest", false],
    ["privacy", false],
    ["terms", false],
    ["support", false],
    ["live_secret", false],
  ]);
  const ready = {
    ...APP,
    scopes: ["profile.basic", "payments"],
    manifest_checked_at: "2026-10-03T00:00:00Z",
    privacy_url: "https://shop.example.mn/privacy",
    terms_url: "https://shop.example.mn/terms",
    support_url: "mailto:help@shop.example.mn",
    has_live_secret: true,
  };
  const items = checklist(ready);
  expect(items.find((item) => item.key === "webhook")).toEqual({ key: "webhook", ok: false, tab: "endpoints" });
  expect(items.filter((item) => !item.ok)).toHaveLength(1);
});

test("a merchant proves no origin but always needs a webhook (submitIssues for kind merchant)", () => {
  const merchant = {
    ...APP,
    kind: "merchant" as const,
    entry_url: "",
    allowed_origins: [],
    channels: [],
    scopes: ["profile.basic", "payments"],
  };
  const keys = checklist(merchant).map((item) => item.key);
  expect(keys).not.toContain("manifest");
  expect(keys).toContain("webhook");
  expect(checklist(merchant).find((item) => item.key === "live_secret")?.tab).toBe("keys");
  // Nothing about where it lives is asked of a merchant, on registering or after.
  expect(validateSettings(toValues(merchant), "merchant")).toEqual({});
  expect(validateRegister({ slug: "vend", name: "Вендинг", entry_url: "", developer_email: "" }, "merchant")).toEqual({});
  expect(validateRegister({ slug: "vend", name: "Вендинг", entry_url: "", developer_email: "" })).toHaveProperty("entry_url");
  expect(
    validateRegister({ slug: "vend", name: "Вендинг", entry_url: "", developer_email: "", icon_url: "http://x.mn/i.png" }, "merchant"),
  ).toHaveProperty("icon_url");
});

test("the manifest template carries what the cross-check compares", () => {
  const manifest = manifestTemplate(APP);
  expect(manifest).toMatchObject({
    omas_version: "1.0",
    slug: APP.slug,
    client_id: APP.live_client_id,
    verification: APP.verification_token,
    entry: APP.entry_url,
    origins: APP.allowed_origins,
    scopes: APP.scopes,
  });
  expect(manifest.icons).toEqual([{ src: APP.icon_url, size: 512 }]);
  expect(manifestLocation(APP)).toBe("https://shop.example.mn/.well-known/gerege-miniapp.json");
});

describe("describeMiniappError", () => {
  test("a known code reads in the reader's language, not as the generic conflict", () => {
    expect(describeMiniappError(refusal(409, { code: "version_conflict", version: 4 }), t)).toBe("miniapp.refusal.version_conflict");
  });

  test("not ready names what is missing", () => {
    const err = refusal(400, {
      code: "not_ready",
      details: [
        { path: "privacy_url", message: "A" },
        { path: "credentials", message: "B" },
      ],
    });
    expect(issuesOf(err)).toHaveLength(2);
    expect(describeMiniappError(err, t)).toBe("miniapp.refusal.not_ready A · B");
  });

  test("a validation error shows the module's first issue", () => {
    expect(describeMiniappError(refusal(400, { code: "validation_error", details: [{ path: "slug", message: "Slug буруу" }] }), t)).toBe(
      "Slug буруу",
    );
  });
});

test("pending consent is what the app asks for and the person has not granted", () => {
  expect(pendingConsent({ consent_scopes: ["profile.email"], granted_scopes: [] })).toEqual(["profile.email"]);
  expect(pendingConsent({ consent_scopes: ["profile.email"], granted_scopes: ["profile.basic", "profile.email"] })).toEqual([]);
});
