"use client";
import { useEffect, useState } from "react";
import { api } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { EIDError, SummaryCards, type Summary, type TP } from "@/features/auth/eid/person-record";
import { BoardSide, SideNote } from "@/shared/board-side";

/** Миний e-ID: CA-ийн summary нэг дуудлагаар, карт бүр өөрийн хуудас руу; тайлбар нь баруун панельд. */
export default function EIDDashboard() {
  const { t } = useI18n();
  const T: TP["T"] = (k, v) => t(k, v);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    api.eidPerson<Summary>("summary").then(setSummary).catch(setError);
  }, []);
  if (error) return <EIDError error={error} T={T} />;
  if (!summary)
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" role="status" aria-label={t("profile.loading")}>
        <Skeleton variant="card" className="h-72 md:col-span-2 xl:row-span-2" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="card" className="h-36" />
        ))}
      </div>
    );
  return (
    <div className="space-y-4">
      <SummaryCards s={summary} T={T} />
      <BoardSide title="e-ID" sub={t("board.side.glance")}>
        <SideNote>{t("profile.eid.lede")}</SideNote>
      </BoardSide>
    </div>
  );
}
