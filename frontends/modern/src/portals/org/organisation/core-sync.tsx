"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's record as the state register holds it, pulled from Gerege Core by its
// registration number. Deliberately a button: it overwrites values on the screen, and doing that on a
// timer would quietly undo Tuesday's edit on Wednesday.

import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";

export function CoreSync({ registered, onSynced }: { registered: boolean; onSynced: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const sync = async () => {
    setBusy(true);
    setNote(null);
    try {
      await api.syncOrganisationFromCore();
      setNote({ ok: true, text: t("core.message.core_synced") });
      onSynced();
    } catch (error) {
      setNote({ ok: false, text: describeError(error, t, t("base.message.error")) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-[13px]",
        registered
          ? "border-line bg-surface text-muted"
          : "tone-amber border-[var(--tone-line)] bg-[var(--tone-soft)] text-[var(--tone-ink)]",
      )}
    >
      {registered ? (
        <RefreshCw className="size-4 shrink-0 text-accent" aria-hidden />
      ) : (
        <AlertTriangle className="size-4 shrink-0" aria-hidden />
      )}
      {/* The words keep a line's width; where there is no room beside them, the button goes under. */}
      <span className="min-w-0 flex-[1_1_16rem]">
        {registered ? (
          t("core.hint.core_sync")
        ) : (
          <>
            <b>{t("core.profile.banner_b")}</b> {t("core.profile.banner_d")}
          </>
        )}
      </span>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full"
        onClick={() => void sync()}
        loading={busy}
        disabled={!registered}
        leadingIcon={<RefreshCw />}
      >
        {t("core.action.core_sync")}
      </Button>
      {note ? <span className={cn("basis-full text-xs", note.ok ? "text-success" : "text-danger")}>{note.text}</span> : null}
    </div>
  );
}
