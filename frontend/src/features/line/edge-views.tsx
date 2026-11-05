"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { MonitorSmartphone, X } from "lucide-react";
import { IconButton } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { LINES, LINE_ORDER } from "@/app/(lines)/edge/[line]/lines";
import type { ShellLine } from "@/shell/shell";
import { setPreview } from "./parts";

// Loaded on the first open: the rail should not carry three screens' code.
const LineScreen = dynamic(() => import("./line-screen"), { ssr: false });

// The embed line (embed.<domain>) is a host, not a device line: there is no
// sign-in to show, so its card hands over to Layout, which draws its shell
// around this very session (onEmbed).
type View = ShellLine | "embed";
const VIEWS: View[] = [...LINE_ORDER, "embed"];
const CARDS: Record<View, { alloy: string; title: string; lede: string }> = {
  ...LINES,
  embed: { alloy: "#7C5CC4", title: "line.embed.title", lede: "line.embed.lede" },
};

/**
 * The rail's way to the device lines (console setting `platform.edge_views`):
 * a card per line, and a card opens that line's screen over the whole window.
 * The same screens the devices draw, in this session — previewing, so a
 * kiosk's idle reset does not sign the viewer out (parts.tsx setPreview).
 */
export function EdgeViews({ onEmbed }: { onEmbed: () => void }) {
  const { t } = useI18n();
  const [picking, setPicking] = useState(false);
  const [line, setLine] = useState<ShellLine | null>(null);

  useEffect(() => {
    if (!picking && !line) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (line) setLine(null);
      else setPicking(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [picking, line]);

  useEffect(() => {
    setPreview(line !== null);
    return () => setPreview(false);
  }, [line]);

  return (
    <>
      <IconButton
        size="sm"
        onClick={() => setPicking(true)}
        aria-label={t("line.edge.open")}
        title={t("line.edge.open")}
        icon={<MonitorSmartphone />}
      />

      {picking &&
        !line &&
        createPortal(
          <div className="fixed inset-0 z-[var(--z-modal)] grid place-items-center bg-black/40 p-4" onClick={() => setPicking(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t("line.edge.title")}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-[760px] rounded-2xl border border-line bg-surface p-5 shadow-xl"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-foreground">{t("line.edge.title")}</h2>
                  <p className="text-sm text-muted">{t("line.edge.lede")}</p>
                </div>
                <IconButton size="sm" onClick={() => setPicking(false)} aria-label={t("line.edge.close")} icon={<X />} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {VIEWS.map((one) => (
                  <button
                    key={one}
                    type="button"
                    onClick={() => {
                      if (one === "embed") {
                        setPicking(false);
                        onEmbed();
                      } else setLine(one);
                    }}
                    className="grid gap-2 rounded-xl border border-line bg-background p-4 text-left hover:border-line-strong hover:bg-background-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="h-1.5 w-10 rounded-full" style={{ background: CARDS[one].alloy }} />
                    <span className="text-xs font-semibold text-muted">{one}</span>
                    <span className="font-bold text-foreground">{t(CARDS[one].title)}</span>
                    <span className="text-sm text-muted">{t(CARDS[one].lede)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* On <body>, above the sticky top bar: the rail cannot raise it. */}
      {line &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t(CARDS[line].title)}
            className="fixed inset-0 z-[var(--z-modal)] overflow-auto bg-background"
          >
            <LineScreen line={line} />
            {/* Top centre: the one spot no line's own chrome uses. */}
            <button
              type="button"
              onClick={() => setLine(null)}
              title="Esc"
              className="fixed left-1/2 top-2 z-[var(--z-popover)] flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/70 px-3 text-xs font-semibold text-white shadow-lg hover:bg-black/85"
            >
              <X className="size-4" aria-hidden="true" />
              {t("line.edge.close")}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
