"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «e-ID-ээс шинэчлэх» on an organisation's representatives: e-ID is asked again what the caller
// represents (POST /me/organisation/representatives, backend person/found.go). When the state register
// names them the director, the director's details fill from their e-ID; «Төлөөлж гарын үсэг зурах
// эрхтэй» is who e-ID names for the register among people signed up here with e-ID — never typed.

import { useState } from "react";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeError } from "@/shared/api/error";
import { request } from "@/shared/api/request";
import { useI18n } from "@/shared/i18n";

export function EIDRefresh({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { director } = await request<{ director: boolean }>("/me/organisation/representatives", { method: "POST" });
      setNote({ ok: true, text: t(director ? "details.eid_refresh.director" : "details.eid_refresh.done") });
      onDone();
    } catch (error) {
      setNote({ ok: false, text: describeError(error, t) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="flex items-center gap-2">
      {note ? <span className={note.ok ? "text-xs text-success" : "text-xs text-danger"}>{note.text}</span> : null}
      <Button size="sm" variant="ghost" loading={busy} leadingIcon={<RefreshCw />} onClick={() => void run()}>
        {t("details.eid_refresh.action")}
      </Button>
    </span>
  );
}
