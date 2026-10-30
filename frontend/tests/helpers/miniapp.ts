/**
 * A mini app as the developer console receives it (devView), in the state the
 * register route leaves it: a draft with the module's defaults. Tests spread
 * it and change what they are about.
 */
import type { DevApp, PublicApp } from "@/features/miniapp/api/miniapp";

export const APP: DevApp = {
  id: "0b8a3c2e-1f4d-4a6b-9c7e-2d5f8a1b3c4d",
  slug: "shop",
  name: "Дэлгүүр",
  subtitle: "",
  icon_url: "https://shop.example.mn/icon-512.png",
  accent_color: "#0B0B0F",
  category: "shopping",
  entry_url: "https://shop.example.mn/",
  allowed_origins: ["https://shop.example.mn"],
  scopes: ["profile.basic"],
  channels: ["ios", "android", "web"],
  bridge_methods: null,
  external_urls: [],
  manifest_url: null,
  manifest_checked_at: null,
  manifest_version: null,
  privacy_url: null,
  terms_url: null,
  support_url: null,
  developer_name: "Дэлгүүр ХХК",
  developer_email: "dev@shop.example.mn",
  verification_token: "omas-verify=abcdefghijklmnop1234",
  status: "draft",
  review_status: "draft",
  review_note: null,
  submitted_at: null,
  reviewed_at: null,
  live_client_id: "mapp_abcdefgh12345678",
  test_client_id: "mapp_test_abcdefgh12345678",
  has_live_secret: false,
  has_test_secret: false,
  webhook_url: null,
  has_webhook_secret: false,
  version: 3,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-02T00:00:00Z",
};

/** The same app as a person sees it, approved, asking for e-mail. */
export const PUBLIC_APP: PublicApp = {
  slug: "shop",
  name: "Дэлгүүр",
  subtitle: "Өдөр бүрийн бараа",
  icon_url: "",
  accent_color: "#E4572E",
  category: "shopping",
  developer_name: "Дэлгүүр ХХК",
  status: "active",
  channels: ["ios", "android", "web"],
  scopes: ["profile.basic", "profile.email"],
  consent_scopes: ["profile.email"],
  privacy_url: "https://shop.example.mn/privacy",
  terms_url: "https://shop.example.mn/terms",
  support_url: "mailto:help@shop.example.mn",
  testing: false,
  connected: false,
  granted_scopes: [],
};

/** A refusal as src/shared/api/client.ts throws it: the message, the status, the code, and the whole body. */
export function refusal(status: number, body: Record<string, unknown>) {
  return Object.assign(new Error(String(body.error ?? "refused")), { status, code: body.code as string | undefined, body });
}
