"use client";

import { useState } from "react";
import { useT } from "../t";

// The Home artboard's state and derived values (its design logic class).
export function useVals() {
  const t = useT();
  const [s, setS] = useState({ open: 0 });
  const set = (p: Partial<typeof s>) => setS((o) => ({ ...o, ...p }));
  const F = [
    [
      t("Nexus бол ERP юу?"),
      t(
        "Үгүй. Nexus нь суурь: танилт, эрх, апп суулгах, гарын үсэг, тайлан, AI, хяналт. Бизнесийн аппууд (агуулах, нэхэмжлэл г.м.) тусдаа distribution-аар каталогоос ирнэ.",
      ),
    ],
    [
      t("Хэн нэвтэрч болох вэ?"),
      t(
        "Платформ хаалттай. Урьдчилан бүртгэгдсэн эсвэл урилгатай хүн л нэвтэрнэ. Байгууллага элсэх QR-ээр ажилтнуудаа хүсэлт илгээлгэж болно.",
      ),
    ],
    [
      t("Манай өгөгдөл бусад байгууллагаас хэрхэн тусгаарлагдах вэ?"),
      t("Query бүрийн tenant шүүлт дээр PostgreSQL-ийн RLS (dbguard) нэмэгдэнэ. Шүүлт мартагдсан ч өөр байгууллагын мөр буцахгүй."),
    ],
    [
      t("Ямар AI ашигладаг вэ?"),
      t(
        "Оператор сонгоно: Gemini, OpenAI, Anthropic Claude, DeepSeek эсвэл Qwen. Яриа ↔ текст нь Gemini-ээр ажилладаг. Тоог app-ын бодит өгөгдлөөс авна — платформ зохиодоггүй.",
      ),
    ],
    [
      t("Өөрийн системээ холбож болох уу?"),
      t(
        "Тийм. Nexus бол OAuth2/OIDC provider — клиент бүртгүүлж PKCE-тэй нэвтрүүлнэ. Эсвэл аппаа Mini app болгон бүрхүүл дотор ажиллуулна.",
      ),
    ],
    [
      t("Утас, компьютер дээр апп бий юу?"),
      t("macOS, iOS/iPadOS, Windows, Android — нэг web shell-ийг нэг bridge гэрээгээр савласан. Linux дээр PWA."),
    ],
    [
      t("Гарын үсэг хуулийн хүчинтэй юу?"),
      t("e-ID Mongolia-ийн PIN2-оор зурсан тоон гарын үсэг нь баталгаажсан (qualified). HSM рэйл нь байгууллагын, энгийн хүчинтэй."),
    ],
  ];
  return {
    faq: F.map(([q, a], i) => {
      const open = s.open === i;
      return {
        q,
        a,
        open,
        openStr: open ? ("true" as const) : ("false" as const),
        icon: open ? "−" : "+",
        iconBg: open ? "#1869eb" : "#e8f0fd",
        iconFg: open ? "#ffffff" : "#1869eb",
        border: open ? "#cfe1fb" : "#e6eaf5",
        bar: open ? "#1869eb" : "transparent",
        shadow: open ? "0 18px 40px -24px rgba(24,105,235,0.45)" : "none",
        num: String(i + 1).padStart(2, "0"),
        numFg: open ? "#1869eb" : "#9aa6cf",
        toggle: () => set({ open: open ? -1 : i }),
      };
    }),
  };
}

export type Vals = ReturnType<typeof useVals>;
