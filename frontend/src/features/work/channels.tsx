"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { api, type WorkChannel, type WorkChannelSetup } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { Failure, WorkScreen, ui } from "./screen";

/** «Мессеж суваг» (/work/channels, backend person/channels.go): Telegram, tied by a code. */
export function WorkChannels() {
  const { t } = useI18n();
  const [channels, setChannels] = useState<WorkChannel[]>([]);
  const [setup, setSetup] = useState<WorkChannelSetup | null>(null);
  const [failure, setFailure] = useState("");
  const read = () =>
    api
      .workChannels()
      .then((r) => {
        setChannels(r.items);
        setSetup(r.setup);
      })
      .catch(() => setSetup({ telegram: { available: false, bot: "" } }));
  useEffect(() => {
    void read();
  }, []);
  const attempt = async (step: () => Promise<unknown>) => {
    setFailure("");
    try {
      await step();
      await read();
    } catch {
      setFailure(t("work.common.failed"));
    }
  };

  const tg = channels.find((c) => c.kind === "telegram");
  const bot = setup?.telegram.bot;
  return (
    <WorkScreen title={t("work.nav.channels")} lede={t("work.channels.lede")}>
      <Failure text={failure} />
      <section className={cn(ui.card, "flex max-w-[520px] flex-col gap-3 p-4", tg?.status === "connected" && "border-success-border")}>
        <div className="flex items-center gap-3">
          <span aria-hidden className={ui.icon}>
            <Send />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold text-foreground">{t("work.channels.telegram")}</span>
            <span className={cn("text-xs", tg?.status === "connected" ? "text-success" : "text-subtle")}>
              {tg?.status === "connected"
                ? t("work.channels.connected", { name: tg.display_name || "Telegram" })
                : setup && !setup.telegram.available
                  ? t("work.channels.not_set_up")
                  : t("work.channels.not_connected")}
            </span>
          </span>
          {tg ? (
            <button type="button" className={ui.small} onClick={() => void attempt(() => api.disconnectWorkChannel("telegram"))}>
              {t("work.channels.disconnect")}
            </button>
          ) : (
            <button
              type="button"
              className={ui.primary}
              disabled={!setup?.telegram.available}
              onClick={() => void attempt(() => api.connectWorkChannel("telegram"))}
            >
              {t("work.channels.connect")}
            </button>
          )}
        </div>
        {tg?.status === "pairing" && tg.pair_code && (
          <div className="flex flex-col gap-2 rounded-[10px] bg-background-muted p-3">
            <span className="text-[13px] text-muted">{t("work.channels.pairing")}</span>
            <code className="font-mono text-xl font-bold tracking-[0.2em] text-foreground">/start {tg.pair_code}</code>
            <div className="flex flex-wrap gap-2">
              {bot && (
                <a href={`https://t.me/${bot}?start=${tg.pair_code}`} target="_blank" rel="noopener noreferrer" className={ui.primary}>
                  {t("work.channels.open_bot")}
                </a>
              )}
              <button type="button" className={ui.small} onClick={() => void read()}>
                {t("work.channels.check")}
              </button>
            </div>
          </div>
        )}
      </section>
    </WorkScreen>
  );
}
