"use client";

import { useState } from "react";
import { useT } from "../t";

type State = {
  sel: number;
  view: "iso" | "top" | "side" | "custom";
  ax: number;
  az: number;
  gap: number;
  glass: number;
  showSettings: boolean;
  look: string;
};

// The Architecture artboard's state and derived values (its design logic class).
export function useVals() {
  const t = useT();
  const [s, setS] = useState<State>({ sel: 2, view: "iso", ax: 56, az: -36, gap: 30, glass: 38, showSettings: false, look: "solid" });
  const set = (p: Partial<typeof s>) => setS((o) => ({ ...o, ...p }));
  const I = {
    web: "M3 4h18v12H3zM8 20h8M12 16v4",
    phone: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
    console: "M3 4h18v16H3zM9 4v16",
    mini: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    lock: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3",
    route: "M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3M6 3a3 3 0 1 1 0 6",
    wall: "M3 5h18v14H3zM3 12h18M9 5v7M15 12v7",
    shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
    key: "M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3",
    code: "M8 8l-5 4 5 4M16 8l5 4-5 4",
    hook: "M18 16a4 4 0 1 1-4-4h-4M10 12L6 4a4 4 0 1 1 6 0",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
    building: "M4 3h16v18H4zM9 7h1M14 7h1M9 11h1M14 11h1",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7",
    sign: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
    clock: "M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    db: "M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5",
    log: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5",
    backup: "M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5",
  };
  const L = [
    {
      short: t("Клиент"),
      rgb: "59,108,240",
      name: t("Клиент"),
      role: t("Нэг web shell, нэг backend"),
      desc: t("Нэг web shell, нэг backend. Linux дээр PWA."),
      c: ["#e8f0fd", "#1869eb", "#cfe1fb", "#a9c4f5", "rgba(234,241,254,0.75)"],
      comps: [
        ["Gerege Nexus", I.web, t("nexus.gerege.net — платформ өөрөө: вэб бүрхүүл ба /api/v1. Next.js + Go.")],
        ["Native", I.phone, t("macOS · iOS · iPadOS · Windows · Android — нэг bridge гэрээ SHELL_CONTRACT v1.6.")],
        ["Mini app", I.mini, t("Host: https апп бүрхүүл дотор frame-ээр нээгдэнэ. Guest: Telegram · банк · Nexus дотор нь.")],
        [t("Операторын консол"), I.console, t("admin.nexus.gerege.net · cp_session · 8 цаг.")],
      ],
    },
    {
      short: "Middleware",
      rgb: "100,116,160",
      name: t("cmd/api · нэг процесс"),
      role: t("Middleware гинж"),
      desc: "RequestID → Tracing → Logger → Recovery → LoadShedder · 1000 → Metrics → SecurityHeaders · CORS · CSRF",
      c: ["#eceff7", "#2b3664", "#d5dcea", "#aeb8d0", "rgba(238,241,247,0.8)"],
      comps: [
        ["RequestID", I.log, "01"],
        ["Tracing", I.route, t("02 · OTel — метрик → trace")],
        ["Logger", I.log, t("03 · Loki лог")],
        ["Recovery", I.backup, "04"],
        ["LoadShedder · 1000", I.wall, t("05 · Зэрэг хүсэлтийн тааз — түүнээс хойш шууд 503")],
        ["Metrics", I.clock, "06 · Prometheus"],
        ["SecurityHeaders · CORS · CSRF", I.lock, t("07 · CSRF хамгаалалт middleware гинжинд")],
      ],
    },
    {
      short: t("Урсгал"),
      rgb: "124,92,230",
      name: t("Гурван урсгал"),
      role: t("Урсгалууд хоорондоо import хийдэггүй — тест батална"),
      desc: t("Ажлын, хүний, операторын урсгал хоорондоо import хийхгүйг компиляцын граф шалгана."),
      c: ["#f4f0fe", "#5b3fc4", "#e4dbfb", "#b9a5f2", "rgba(241,236,253,0.8)"],
      comps: [
        [
          t("Ажлын урсгал"),
          I.building,
          t("/api/v1/* — Байгууллага доторх хүн: гишүүнчлэл, эрх, апп, баримт, тайлан, SSO. nexus.gerege.net · session_token"),
        ],
        [
          t("Хүний урсгал"),
          I.user,
          t(
            "/api/v1/me/* — Хүн өөрөө, аль ч байгууллагаас гадуур: түүнд ирсэн зүйлс, хүсэлт, хувийн аппууд. nexus.gerege.net · session_token",
          ),
        ],
        [
          t("Операторын урсгал"),
          I.shield,
          t(
            "/api/platform/v1/* — Суулгацыг удирдагч: байгууллагын амьдралын мөчлөг, аудит, квот, тохиргоо. admin.nexus.gerege.net · cp_session",
          ),
        ],
      ],
    },
    {
      short: t("Цөм"),
      rgb: "40,90,225",
      name: t("internal/platform — дундын цөм"),
      role: t("Урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй."),
      desc: t("Урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй."),
      c: ["#dfe8fd", "#1869eb", "#b6c8f6", "#7f9fed", "rgba(223,232,253,0.85)"],
      comps: [
        ["dbguard", I.db, t("PostgreSQL RLS — dbguard хоёр дахь хана")],
        ["eidflow", I.key, "internal/platform/eidflow"],
        ["flags", I.grid, "internal/platform/flags"],
        ["security", I.shield, "internal/platform/security"],
        ["telemetry", I.clock, "internal/platform/telemetry"],
        ["resilience", I.wall, "internal/platform/resilience"],
        ["settings", I.code, "internal/platform/settings"],
      ],
    },
    {
      short: "PostgreSQL",
      rgb: "22,150,100",
      name: "PostgreSQL",
      role: t("Гурван schema · RLS бодлого · dbguard"),
      desc: t("workspace · registry · operator — хүснэгтийн тоог тест тоолж, хил давахыг барина."),
      c: ["#eaf8f4", "#0b7a6b", "#cdede5", "#9ddccf", "rgba(231,246,239,0.8)"],
      comps: [
        ["workspace", I.db, t("33 хүснэгт")],
        ["registry", I.grid, t("24 хүснэгт")],
        ["operator", I.log, t("8 хүснэгт")],
        [t("Нөөцлөлт"), I.backup, t("pg_dump · age шифрлэлт · гадаад bucket")],
      ],
    },
  ];
  // [rotateX, rotateZ, rig top] per view, tuned so the whole stack sits inside the 640px stage
  const N = L.length;
  const G = s.look === "glass";
  const PRESETS = { iso: [56, -36], top: [14, -18], side: [72, -28] };
  const ax = s.ax,
    az = s.az,
    gap = s.gap;

  const PW = 520,
    PAD = 22,
    CG = 10;
  const layers = L.map((l, i) => {
    const on = s.sel === i;
    const per = l.comps.length > 4 ? 3 : 2;
    const rows = Math.ceil(l.comps.length / per);
    const w = Math.floor((PW - PAD * 2 - CG * (per - 1)) / per);
    const h = rows > 2 ? 62 : rows > 1 ? 74 : 92;
    const top0 = Math.round((300 - (rows * h + (rows - 1) * CG)) / 2);
    const comps = l.comps.map(([name, icon, desc], j) => ({
      name,
      icon,
      desc,
      w,
      h,
      x: PAD + (j % per) * (w + CG),
      y: top0 + Math.floor(j / per) * (h + CG),
    }));
    return {
      n: i + 1,
      short: l.short,
      name: l.name,
      role: l.role,
      desc: l.desc,
      comps,
      on,
      tint: l.c[0],
      fg: l.c[1],
      showComps: G || on,
      // glass look: every layer is translucent so the whole stack reads through
      side: G ? "rgba(" + l.rgb + "," + (on ? 0.16 : 0.04) + ")" : on ? l.c[2] : "#e3e8f3",
      edge: on ? l.c[1] : G ? "rgba(" + l.rgb + ",0.45)" : l.c[3],
      plane: G ? (on ? "rgba(" + l.rgb + ",0.12)" : "rgba(255,255,255," + s.glass / 100 + ")") : on ? l.c[0] : "#f8fafe",
      borderW: on ? 2 : 1,
      labelOpacity: on ? 1 : !G && i < s.sel ? 0 : 0.8,
      count: l.comps.length + t(" бүрэлдэхүүн"),
      compsN: String(l.comps.length),
      compBg: G ? (on ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.55)") : "#ffffff",
      compOpacity: G && !on ? 0.7 : 1,
      // solid look: layers above the selected one lift away and fade so it is never hidden
      z: (N - 1 - i) * gap + (on ? 16 : 0) + (!G && i < s.sel ? 24 : 0),
      opacity: !G && i < s.sel ? 0.16 : 1,
      onStr: on ? ("true" as const) : ("false" as const),
      glow: on ? "0 24px 60px rgba(" + l.rgb + ",0.30)" : G ? "none" : "0 6px 14px rgba(15,26,74,0.06)",
      tagBg: on ? l.c[0] : "#ffffff",
      tagBorder: on ? l.c[1] : "#e6eaf5",
      pick: () => set({ sel: i }),
    };
  });
  // project each layer's left corner to screen space (orthographic: rotateX(ax) * rotateZ(az))
  const rad = (d: number) => (d * Math.PI) / 180;
  const proj = (x: number, y: number, z: number): [number, number] => {
    const b = rad(az),
      a = rad(ax);
    const x1 = x * Math.cos(b) - y * Math.sin(b);
    const y1 = x * Math.sin(b) + y * Math.cos(b);
    return [x1, y1 * Math.cos(a) - z * Math.sin(a)];
  };
  // auto-fit: project every corner, centre the stack in the 840x640 scene and scale down if it is too big
  const all: [number, number][] = [];
  const corners = layers.map((Ly) => {
    const cs = [
      [-260, -150],
      [260, -150],
      [260, 150],
      [-260, 150],
    ].map(([x, y]) => proj(x, y, Ly.z));
    all.push(...cs);
    return cs;
  });
  const minX = Math.min(...all.map((c) => c[0])),
    maxX = Math.max(...all.map((c) => c[0])),
    minY = Math.min(...all.map((c) => c[1])),
    maxY = Math.max(...all.map((c) => c[1]));
  // labels live in the chip row now, so the stack can use the whole stage: grow or shrink to fit
  // always compact: fill the width, then make the stage only as tall as the scaled stack
  const fit = Math.min(1.8, 820 / (maxX - minX + 20));
  const stageH = Math.round((maxY - minY) * fit + 48);
  const rigLeft = Math.round(430 - 260 - (minX + maxX) / 2),
    rigTop = Math.round(stageH / 2 - 150 - (minY + maxY) / 2);
  const placed = layers.map((Ly, i) => {
    const left = corners[i].reduce((m, c) => (c[0] < m[0] ? c : m));
    return { ...Ly, lx: Math.round(rigLeft + 260 + left[0] - 14), ly: Math.round(rigTop + 150 + left[1]) };
  });
  const flowDefs = [
    [t("Клиент"), t("Nexus бүрхүүл, Native, Mini app эсвэл консол."), 0],
    ["Middleware", "RequestID → … → SecurityHeaders · CORS · CSRF.", 1],
    [t("Урсгал"), "/api/v1/* · /api/v1/me/* · /api/platform/v1/*", 2],
    [t("Цөм"), t("internal/platform — дундын цөм."), 3],
    ["PostgreSQL", "SET ROLE gerege_nexus_tenant · SET app.current_tenant = <id>", 4],
    [t("Аудит"), t("Консолын бичих үйлдэл бүр аудитад."), 4],
  ] as const;
  return {
    views: (
      [
        ["iso", t("Изометр")],
        ["top", t("Дээрээс")],
        ["side", t("Хажуугаас")],
      ] as const
    ).map(([k, label]) => ({
      label,
      onStr: s.view === k ? ("true" as const) : ("false" as const),
      bg: s.view === k ? "#ffffff" : "transparent",
      shadow: s.view === k ? "0 1px 3px rgba(15,26,74,0.12)" : "none",
      pick: () => set({ view: k, ax: PRESETS[k][0], az: PRESETS[k][1] }),
    })),
    ax,
    az,
    rigTop,
    rigLeft,
    fit,
    stageH,
    halfH: Math.round(stageH / 2),
    bz: -az,
    bx: -ax,
    looks: (
      [
        ["glass", t("Шил")],
        ["solid", t("Хатуу")],
      ] as const
    ).map(([k, label]) => ({
      label,
      onStr: s.look === k ? ("true" as const) : ("false" as const),
      bg: s.look === k ? "#ffffff" : "transparent",
      shadow: s.look === k ? "0 1px 3px rgba(15,26,74,0.12)" : "none",
      pick: () => set({ look: k }),
    })),
    settingsOpen: s.showSettings,
    settingsStr: s.showSettings ? ("true" as const) : ("false" as const),
    toggleSettings: () => set({ showSettings: !s.showSettings }),
    sliders: (
      [
        ["ax", t("Хазайлт"), 0, 80, 1, "°"],
        ["az", t("Эргэлт"), -90, 0, 1, "°"],
        ["gap", t("Давхаргын зай"), 20, 60, 2, "px"],
        ["glass", t("Тунгалаг"), 10, 90, 2, "%"],
      ] as const
    ).map(([k, label, min, max, step, unit]) => ({
      label,
      min,
      max,
      step,
      value: s[k],
      text: s[k] + unit,
      onInput: (e: React.ChangeEvent<HTMLInputElement>) =>
        set({ [k]: Number(e.target.value), view: k === "ax" || k === "az" ? "custom" : s.view }),
    })),
    resetView: () => set({ view: "iso", ax: 56, az: -36, gap: 30, glass: 38 }),
    layers: placed,
    sel: placed[s.sel],
    prevLayer: () => set({ sel: Math.max(0, s.sel - 1) }),
    nextLayer: () => set({ sel: Math.min(N - 1, s.sel + 1) }),
    flow: flowDefs.map(([title, desc, li], i) => ({
      n: i + 1,
      title,
      desc,
      layerN: li + 1,
      icon: [I.web, I.route, I.building, I.grid, I.db, I.log][i],
      onStr: s.sel === li ? ("true" as const) : ("false" as const),
      iconBg: s.sel === li ? L[li].c[2] : L[li].c[0],
      iconFg: L[li].c[1],
      shadow: s.sel === li ? "0 12px 24px -10px rgba(" + L[li].rgb + ",0.8)" : "none",
      bg: s.sel === li ? L[li].c[0] : "#f6f8fc",
      border: s.sel === li ? L[li].c[1] : "#eceff7",
      pick: () => set({ sel: li }),
    })),
    principles: [
      [t("Урсгалын хил"), t("Ажлын, хүний, операторын урсгал хоорондоо import хийхгүйг компиляцын граф шалгана")],
      [t("Гурван schema"), t("workspace · registry · operator — хүснэгтийн тоог тест тоолж, хил давахыг барина")],
      [t("Замын golden файл"), t("Шинэ HTTP зам бүр файлд бичигдэнэ — санамсаргүй нэмэгдэж чадахгүй")],
      [
        t("Хоёр давхар хана"),
        t("Query бүрийн tenant шүүлт дээр PostgreSQL-ийн RLS (dbguard) нэмэгдэнэ. Шүүлт мартагдсан ч өөр байгууллагын мөр буцахгүй."),
      ],
      [
        t("Нэг cookie бүх хаалгыг онгойлгохгүй"),
        t("Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай — тиймээс нэг нь унавал нөгөө нь хамт унахгүй."),
      ],
      [t("Хаягууд кодод биш"), t("Хаягууд кодод биш, суулгацын тохиргоонд. Тохируулаагүй үйлчилгээ нүүрэнд харагдахгүй.")],
    ].map(([title, desc], i) => {
      const m = [
        [I.route, "#5b3fc4", "#f4f0fe", "compile graph"],
        [I.db, "#0b7a6b", "#eaf8f4", "workspace · registry · operator"],
        [I.log, "#1869eb", "#e8f0fd", "golden file"],
        [I.wall, "#b23a26", "#fdf0ed", "RLS · dbguard"],
        [I.lock, "#9a5a00", "#fff4e0", "cookie · origin"],
        [I.code, "#2b3664", "#eceff7", t("тохиргоо")],
      ][i];
      return { n: i + 1, title, desc, icon: m[0], fg: m[1], bg: m[2], tag: m[3], ghost: m[2] };
    }),
  };
}

export type Vals = ReturnType<typeof useVals>;
