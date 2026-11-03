/**
 * deviceLine — native бүрхүүлийн төхөөрөмжийн шугам.
 *
 * Бүх клиент НЭГ гарал дээр (`PUBLIC_ORIGIN`, ж: nexus.gerege.net) ажиллана —
 * хөтөч ч, native бүрхүүл ч. Шугамыг host биш **User-Agent** дахь бүрхүүлийн
 * тэмдэгт хэлнэ: native webview бүр өөрийн UA-гийн төгсгөлд
 * `GeregeShell/<шугам>` нэмдэг (iOS/Android → `mobile`). Тэмдэгтгүй бол хөтчийн
 * шугам — тэнд юу ч өөрчлөгдөхгүй.
 *
 * Ширээний апп (macOS/Windows) 2026-11-03-аас шугам биш: тэр нь «Nexus Work»
 * (`/work`, `shell/work-shell.tsx`) — тэмдэгтгүй, вэбийн бүрэн апп. Түүнийг
 * `window.GeregeShell.formFactor === "desktop"`-оор таньдаг (layout.tsx).
 *
 * 2026-10-15 хүртэл шугам бүр өөрийн host-тай байв (`desktop.`, `mobile.`,
 * `kiosk.`, `pos.`). Тэр нь DNS/TLS/nginx/ALLOWED_ORIGINS-ийг шугам бүрт,
 * distribution бүрт давхарлуулдаг байсан бөгөөд үүний оронд өгдөг байсан
 * зүйл (host-only cookie тусгаарлалт) нь native дээр аль хэдийн бий: webview
 * бүр өөрийн cookie сантай.
 *
 * Шугам нь зөвхөн UX шийдвэр (`/login`-ыг хаах, шугамын нүүр) тул UA-г хуурах
 * нь эрх олгохгүй — хөтөч UA-гаа сольж ирвэл зөвхөн нэвтрэх дэлгэцээ алдана.
 *
 * Хөтчийн хувьд шугам нь дэд домэйн (`mobile.`, `kiosk.`, `pos.`
 * + `PUBLIC_ORIGIN`-ий host, `*.localhost`): `/` нь шугамын дэлгэц болно, харин
 * `/login` нээлттэй — бүрхүүлгүй тул хөтөч өөрөө нэвтэрнэ. Cookie host-only тул
 * киоскийн session ажлын ширээнийхтэй холилдохгүй. Бүрхүүл үргэлж үндсэн гарал
 * дээр, UA-гаар — энэ нь түүнийг хөндөхгүй.
 *
 * Шугамын бүртгэл: `native-apps/shared/device_lines.json` — шугам нэмэхэд
 * хоёуланг нь өөрчилнө.
 */

import type { ShellFormFactor, ShellLine } from "@/shell/shell";

export interface DeviceLine {
  line: ShellLine;
  formFactor: ShellFormFactor;
}

const LINES: Record<string, DeviceLine> = {
  mobile: { line: "mobile", formFactor: "mobile" },
  kiosk: { line: "kiosk", formFactor: "kiosk" },
};

/** Шугамын дэлгэцийн дотоод зам. Хаяг нь `/` — `proxy.ts` үүн рүү rewrite хийнэ. */
export function lineScreenPath(line: DeviceLine): string {
  return `/edge/${line.line}`;
}

/** Middleware-ээс доош дамжуулах толгой. Хөтчийн шугам дээр огт тавигдахгүй. */
export const DEVICE_LINE_HEADER = "x-gerege-device-line";

const SHELL_TOKEN = /(?:^|\s)GeregeShell\/([a-z]+)(?:\s|$)/;

/** User-Agent-аас шугамыг уншина. Тэмдэгтгүй эсвэл танихгүй бол `null` — хөтөч. */
export function deviceLineFromUserAgent(ua: string | null | undefined): DeviceLine | null {
  const name = ua?.match(SHELL_TOKEN)?.[1];
  return (name && LINES[name]) || null;
}

/**
 * Host-оос шугамыг уншина: хамгийн зүүн шошго нь шугамын нэр, ард нь дор хаяж
 * нэг шошго (`kiosk.nexus.gerege.net`, `kiosk.localhost`). Порт хамаарахгүй.
 */
export function deviceLineFromHost(host: string | null | undefined): DeviceLine | null {
  const [label, ...rest] = (host ?? "").split(":")[0].toLowerCase().split(".");
  return (rest.length > 0 && LINES[label]) || null;
}

/** Хөтөч дээр ажиллаж байгаа шугам. SSR-д үргэлж `null`. */
export function currentDeviceLine(): DeviceLine | null {
  if (typeof navigator === "undefined") return null;
  return deviceLineFromUserAgent(navigator.userAgent);
}
