/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { request } from "@/shared/api/request";

/** The setup status as the browser reads it (the settings page names the console from it). */
export function setupStatus() {
  return request<{ console_url?: string }>("/setup/status");
}

/**
 * The rule the console's first operator's password is held to.
 *
 * It repeats operator.MinPasswordLength, which is the authority: the server
 * refuses a shorter one whatever this says. What it buys is the refusal
 * arriving before the form is submitted rather than after.
 */
export const MIN_SETUP_PASSWORD = 12;

/**
 * Нийтийн сайт ямар төлөвт байна: `setup` — оператор ч, байгууллага ч алга
 * (шидтэн рүү), `closed` — тохируулж байгаа, консолоос нээгээгүй
 * (`platform.launched`), `open` — ердийн.
 *
 * Тохируулаагүй суулгац дээр нүүр хуудас бол худал: платформын танилцуулга,
 * «Нэвтрэх» товч, стор — гурвуулаа хэн ч нэвтэрч чадахгүй систем дээр зогсож
 * байна.
 *
 * `src/features/store/storefront.ts`-ийн шалтгаанаар серверийн зүгээс: хуудсыг илгээхээс өмнө
 * шийдэгдэх ёстой, эс бөгөөс нүүр хуудас нэг зурагдаад дараа нь үсэрнэ.
 *
 * Аливаа алдаанд `open` — нэг fetch унасны улмаас нүүр хуудсаа алдах нь
 * тохируулаагүй суулгац дээр танилцуулга үзүүлэхээс дор.
 */
export async function siteStateOnServer(): Promise<"setup" | "closed" | "open"> {
  const base = process.env.API_INTERNAL_URL;
  if (!base) return "open";
  try {
    // Cached for a short while: each answer flips once in a deployment's
    // life, and every visit to / used to pay a backend round trip for a value
    // that had not changed in months.
    const status = await request<{ required?: boolean; launched?: boolean }>("/setup/status", {
      base: base.replace(/\/$/, ""),
      next: { revalidate: 30 },
      timeout: false,
    });
    if (status.required === true) return "setup";
    return status.launched === false ? "closed" : "open";
  } catch {
    return "open";
  }
}

/**
 * The admin console's address as the backend gives it (setup.ConsoleURL): its
 * own host's /cp, or this host's /cp where none is configured. Empty on any
 * failure — /opening then names the console without linking it.
 */
export async function consoleURLOnServer(): Promise<string> {
  const base = process.env.API_INTERNAL_URL;
  if (!base) return "";
  try {
    // The same request siteStateOnServer makes, so Next answers both from one fetch.
    const status = await request<{ console_url?: string }>("/setup/status", {
      base: base.replace(/\/$/, ""),
      next: { revalidate: 30 },
      timeout: false,
    });
    return status.console_url ?? "";
  } catch {
    return "";
  }
}
