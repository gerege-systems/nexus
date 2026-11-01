"use client";

import { useState } from "react";
import { useT } from "../t";

// The Subsystems artboard's state and derived values (its design logic class).
export function useVals() {
  const t = useT();
  const [s, setS] = useState({ fs: false });
  const set = (p: Partial<typeof s>) => setS((o) => ({ ...o, ...p }));
  const fs = s.fs;
  return {
    fs,
    fsLabel: fs ? t("Хаах") : t("Бүтэн дэлгэц"),
    fsIcon: fs ? "M18 6L6 18M6 6l12 12" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    fsWrap: fs
      ? "position: fixed; inset: 0; z-index: 80; background: rgba(15,26,74,0.35); backdrop-filter: blur(6px); padding: 20px; box-sizing: border-box; display: flex; align-items: center; justify-content: center"
      : "position: relative",
    fsCard: fs
      ? "position: relative; width: 100%; height: 100%; background: linear-gradient(180deg, #f7f9ff, #eaf0fc); border-radius: 28px; overflow: hidden; display: flex; align-items: center; justify-content: center; box-shadow: 0 40px 80px -30px rgba(15,26,74,0.6)"
      : "position: relative; background: linear-gradient(180deg, #f7f9ff, #eaf0fc); border: 1px solid #e3e9f6; border-radius: 32px; overflow: hidden",
    fsInner: fs ? "position: relative; width: min(100%, calc((100vh - 40px) * 1.68)); max-height: 100%" : "position: relative; width: 100%",
    toggleFs: () => set({ fs: !fs }),
  };
}

export type Vals = ReturnType<typeof useVals>;
