"use client";

import { useState } from "react";
import { useT } from "../t";

// The Console artboard's state and derived values (its design logic class).
export function useVals() {
  const t = useT();
  const [s, setS] = useState({ role: -1 });
  const set = (p: Partial<typeof s>) => setS((o) => ({ ...o, ...p }));
  const R = [
    [
      "superadmin",
      "super",
      t("бүх чадвар"),
      t("Устгал, deploy, операторын бүртгэл. Устгал 30 хоногийн дараа хэрэгжинэ — тэр хооронд нэг товчоор буцна."),
    ],
    ["operator", "operator", t("10 чадвар"), t("Байгууллага үүсгэх, түр зогсоох, квот, тохиргоо, flag, зарлал.")],
    ["support", "support", t("4 чадвар"), t("Байгууллагын дотор харж туслана — үүсгэж, устгаж чадахгүй.")],
    ["auditor", "auditor", t("3 чадвар"), t("Бүгдийг уншина, юу ч өөрчилж чадахгүй. Платформыг шалгагч.")],
  ];
  const M = [
    [t("Аудит унших"), [1, 1, 1, 1]],
    [t("Байгууллага үүсгэх · зогсоох"), [1, 1, 0, 0]],
    [t("Квот · тохиргоо · flag"), [1, 1, 0, 0]],
    [t("Дотор нь харж туслах"), [1, 1, 1, 0]],
    ["Impersonation", [1, 0, 1, 0]],
    [t("Устгах · deploy"), [1, 0, 0, 0]],
  ] as [string, number[]][];
  return {
    roles: R.map(([id, , caps, desc], i) => ({
      id,
      caps,
      desc,
      icon: [
        "M12 2l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 9l6-1z",
        "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
        "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z",
        "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
      ][i],
      w: ["100%", "67%", "27%", "20%"][i],
      iconBg: s.role === i ? "#9a5a00" : "#fff4e0",
      iconFg: s.role === i ? "#ffffff" : "#9a5a00",
      shadow: s.role === i ? "0 18px 36px -22px rgba(180,83,9,0.6)" : "none",
      onStr: s.role === i ? ("true" as const) : ("false" as const),
      bg: s.role === i ? "#fffaf1" : "#ffffff",
      border: s.role === i ? "#f6c77a" : "#e6eaf5",
      pick: () => set({ role: s.role === i ? -1 : i }),
    })),
    cols: R.map(([, label], i) => ({
      label,
      bg: s.role === i ? "#fff4e0" : "#f6f8fc",
      pill: s.role === i ? "#ffffff" : "transparent",
      fg: s.role === i ? "#9a5a00" : "#2b3664",
    })),
    matrix: M.map(([name, v], j) => ({
      name,
      icon: [
        "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
        "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M2 21h20",
        "M4 22V4M4 4h12l-2 4 2 4H4",
        "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
        "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z",
        "M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15",
      ][j],
      cells: v.map((y, i) => ({
        aria: y ? t("тийм") : t("үгүй"),
        mark: y ? "✓" : "–",
        dotBg: y ? "#eaf8f4" : "#f5f7fc",
        dotFg: y ? "#0b7a6b" : "#b8c0d6",
        bg: s.role === i ? "#fffaf1" : "transparent",
      })),
    })),
  };
}

export type Vals = ReturnType<typeof useVals>;
