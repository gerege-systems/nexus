/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The help desk's words, on a person's page of the console (portals/admin/console/person-help.tsx),
// registered with the console's own (src/shared/i18n/apps/cp.ts).
export const cpSupport = {
  "cp.support.title": { mn: "Тусламж", en: "Help desk" },
  "cp.support.sub": {
    mn: "Нэвтрэлтэд нь л туслана — мэдээллийг нь харахгүй.",
    en: "Help with getting in only — nothing they keep is read.",
  },
  "cp.support.unlock": { mn: "Түгжээ тайлах", en: "Unlock" },
  "cp.support.unlock_detail": {
    mn: "Буруу нууц үгээр түгжигдсэн бүртгэлийг нээнэ.",
    en: "Opens an account locked by wrong passwords.",
  },
  "cp.support.revoke": { mn: "Бүх session-ийг дуусгах", en: "End every session" },
  "cp.support.revoke_detail": {
    mn: "Энэ хүн бүх төхөөрөмжөөсөө гарна.",
    en: "Signs this person out on every device.",
  },
  "cp.support.link": { mn: "Нэвтрэх холбоос илгээх", en: "Send a way back in" },
  "cp.support.link_detail": {
    mn: "Шинэ нууц үг тохируулах код имэйлээр очно; хаягийг нь хүнд дамжуулна.",
    en: "A code to set a new password is mailed; pass the address on to them.",
  },
  "cp.support.link_sent": { mn: "Илгээлээ. Хаяг: {url}", en: "Sent. Address: {url}" },
} as const;
