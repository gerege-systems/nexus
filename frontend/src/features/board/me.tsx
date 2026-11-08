"use client";

/**
 * «Нүүр» of the person's side (/board): what is theirs alone — eID, signature, security, their
 * organisations — laid out with the report kit (./report), and where to change each. What they
 * did is «Тайлан» (./me-report).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, KeyRound, Lock, MonitorSmartphone, UserRound } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { BoardFrame, useAsks } from "./frame";
import { Kpi, Kpis, Panel, PanelRow, Panels, ReportHead } from "./report";

type Profile = Awaited<ReturnType<typeof api.profile>>;
const link = "text-[13px] font-bold text-[var(--board)]";

export function MeBoard() {
  const { t } = useI18n();
  const asks = useAsks();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signature, setSignature] = useState("");

  useEffect(() => {
    api.profile().then(setProfile, () => {});
    // The signature the person adopted when signing (features/esign/adopt-mark: this browser's).
    try {
      setSignature((JSON.parse(localStorage.getItem("esign-adopted") || "{}") as { signature?: string }).signature || "");
    } catch {}
  }, []);

  const eid = profile?.identities.find((i) => i.kind === "eid");
  const noPassword = !!profile && !(profile as { has_password?: boolean }).has_password;
  return (
    <BoardFrame side="me" me={profile?.name || ""} waiting={asks?.length ?? 0}>
      <ReportHead
        title={profile?.name || " "}
        sub={
          <span className="flex items-center gap-1.5 font-semibold text-[var(--board)] [&>svg]:size-3.5">
            <Lock aria-hidden />
            {t("board.me.private")}
          </span>
        }
      />

      <Kpis>
        <Kpi
          label={t("board.me.eid")}
          value={profile ? t(eid ? "board.me.eid_on" : "board.me.eid_off") : null}
          note={
            <Link href="/board/settings" className={link}>
              {t(eid ? "board.me.eid_open" : "board.me.eid_link")}
            </Link>
          }
        />
        <Kpi
          label={t("board.me.memberships")}
          value={profile?.organisations.length ?? null}
          note={
            <Link href="/board/settings" className={link}>
              {t("board.me.memberships")} →
            </Link>
          }
        />
        <Kpi label={t("board.me.devices")} value={profile?.active_sessions ?? null} note={t("board.me.devices_note")} />
        <Kpi
          label={t("board.overview.waiting")}
          value={asks ? asks.length : null}
          note={t(asks?.length ? "board.overview.waiting_you" : "board.org.clear")}
        />
      </Kpis>

      <Panels>
        <Panel title={t("board.me.security")} note={noPassword ? t("board.me.tips", { n: 1 }) : undefined}>
          {noPassword ? (
            <div className="tone-amber mt-4 flex items-center gap-2.5 rounded-xl bg-[color-mix(in_srgb,var(--tone-fg)_10%,transparent)] p-2.5">
              <KeyRound aria-hidden className="size-[18px] text-[var(--tone-fg)]" />
              <span className="flex-1 text-[13px]">{t("board.me.no_password")}</span>
              <Link
                href="/board/settings/security"
                className="flex h-[34px] items-center rounded-[9px] bg-[var(--board)] px-3 text-[12.5px] font-bold text-on-accent"
              >
                {t("board.me.add")}
              </Link>
            </div>
          ) : profile ? (
            <p className="m-0 py-6 text-center text-[13.5px] text-subtle">{t("board.me.safe")}</p>
          ) : null}
        </Panel>
        <Panel
          title={t("board.me.signature")}
          note={
            <Link href="/account/sign" className={link}>
              {t("board.me.signature_change")}
            </Link>
          }
        >
          <div className="mt-4 grid h-20 place-items-center rounded-xl border border-dashed border-[color-mix(in_srgb,var(--board)_35%,transparent)] bg-background text-[12.5px] text-subtle">
            {signature ? (
              // eslint-disable-next-line @next/next/no-img-element -- a data URL from this browser
              <img src={signature} alt={t("board.me.signature")} className="max-h-16 max-w-full object-contain" />
            ) : (
              t("board.me.signature_none")
            )}
          </div>
        </Panel>
        <Panel title={t("board.me.my_orgs")} empty={t("board.no_org")}>
          {(profile?.organisations ?? []).slice(0, 4).map((o) => (
            <PanelRow
              key={o.id}
              mark={<Building2 aria-hidden className="size-[18px] shrink-0 text-[var(--board)]" />}
              title={o.name}
              line={o.slug}
            />
          ))}
        </Panel>
        <Panel title={t("board.overview.shortcuts")}>
          {(
            [
              [<UserRound key="i" />, "board.me.profile", "/board/settings"],
              [<MonitorSmartphone key="i" />, "board.me.devices", "/board/settings/security"],
              [<Building2 key="i" />, "board.me.memberships", "/board/settings"],
            ] as const
          ).map(([icon, label, href]) => (
            <Link
              key={label}
              href={href}
              className="flex min-h-[52px] items-center gap-3 border-b border-line last:border-b-0 hover:bg-surface-hover [&>svg]:size-[18px]"
            >
              {icon}
              <span className="flex-1 text-sm font-semibold">{t(label)}</span>
              <ChevronRight aria-hidden className="text-subtle" />
            </Link>
          ))}
        </Panel>
      </Panels>
    </BoardFrame>
  );
}
