"use client";

/** «Би» (/board): what is the person's alone — eID, signature, security — and where to change it. */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, KeyRound, Lock, MonitorSmartphone, SlidersHorizontal, UserRound } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { BoardFrame, card, useAsks } from "./frame";

type Profile = Awaited<ReturnType<typeof api.profile>>;
const link = "text-[13.5px] font-bold text-[var(--board)]";

export function MeBoard() {
  const { t } = useI18n();
  const asks = useAsks();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [passkeys, setPasskeys] = useState<number | null>(null);
  const [signature, setSignature] = useState("");

  useEffect(() => {
    api.profile().then(setProfile, () => {});
    api.passkeys().then(
      (r) => setPasskeys(r.passkeys.length),
      () => setPasskeys(0),
    );
    // The signature the person adopted when signing (features/esign/adopt-mark: this browser's).
    try {
      setSignature((JSON.parse(localStorage.getItem("esign-adopted") || "{}") as { signature?: string }).signature || "");
    } catch {}
  }, []);

  const eid = profile?.identities.find((i) => i.kind === "eid");
  const tips = passkeys === 0 ? 1 : 0;

  return (
    <BoardFrame side="me" me={profile?.name || ""} waiting={asks?.length ?? 0}>
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--board)] [&>svg]:size-3.5">
          <Lock aria-hidden />
          {t("board.me.private")}
        </span>
        <h1 className="m-0 text-[30px] font-extrabold tracking-[-0.02em]">{profile?.name || " "}</h1>
      </div>

      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div className={cn(card, "flex flex-col gap-3 p-5")}>
          <div className="flex items-center justify-between">
            <b className="text-[15px]">{t("board.me.eid")}</b>
            <span className="rounded-full bg-[color-mix(in_srgb,var(--board)_12%,transparent)] px-2.5 py-[3px] text-xs font-bold text-[var(--board)]">
              {t(eid ? "board.me.eid_on" : "board.me.eid_off")}
            </span>
          </div>
          <span className="truncate text-[13.5px] text-subtle">{[eid?.name, profile?.email].filter(Boolean).join(" · ") || "—"}</span>
          <Link href="/account/profile" className={link}>
            {t(eid ? "board.me.eid_open" : "board.me.eid_link")}
          </Link>
        </div>

        <div className={cn(card, "flex flex-col gap-3 p-5")}>
          <b className="text-[15px]">{t("board.me.signature")}</b>
          <div className="grid h-14 place-items-center rounded-xl border border-dashed border-[color-mix(in_srgb,var(--board)_35%,transparent)] bg-background text-[12.5px] text-subtle">
            {signature ? (
              // eslint-disable-next-line @next/next/no-img-element -- a data URL from this browser
              <img src={signature} alt={t("board.me.signature")} className="max-h-12 max-w-full object-contain" />
            ) : (
              t("board.me.signature_none")
            )}
          </div>
          <Link href="/account/sign" className={link}>
            {t("board.me.signature_change")}
          </Link>
        </div>

        <div className={cn(card, "flex flex-col gap-3 p-5")}>
          <div className="flex items-center justify-between">
            <b className="text-[15px]">{t("board.me.security")}</b>
            {tips ? <span className="text-xs text-subtle">{t("board.me.tips", { n: tips })}</span> : null}
          </div>
          {passkeys === 0 ? (
            <div className="tone-amber flex items-center gap-2.5 rounded-xl bg-[color-mix(in_srgb,var(--tone-fg)_10%,transparent)] p-2.5">
              <KeyRound aria-hidden className="size-[18px] text-[var(--tone-fg)]" />
              <span className="flex-1 text-[13px]">{t("board.me.no_passkey")}</span>
              <Link
                href="/account/settings"
                className="flex h-[34px] items-center rounded-[9px] bg-[var(--board)] px-3 text-[12.5px] font-bold text-on-accent"
              >
                {t("board.me.add")}
              </Link>
            </div>
          ) : passkeys ? (
            <span className="text-[13px] text-subtle">{t("board.me.safe")}</span>
          ) : null}
        </div>
      </section>

      <section className={cn(card, "overflow-hidden")}>
        {(
          [
            [<UserRound key="i" />, "board.me.profile", "/account/profile", ""],
            [<MonitorSmartphone key="i" />, "board.me.devices", "/account/settings", profile ? String(profile.active_sessions) : ""],
            [
              <Building2 key="i" />,
              "board.me.memberships",
              "/account/profile",
              profile ? t("board.me.n_orgs", { n: profile.organisations.length }) : "",
            ],
            [<SlidersHorizontal key="i" />, "board.me.appearance", "/account/settings/appearance", ""],
          ] as const
        ).map(([icon, label, href, note]) => (
          <Link
            key={label}
            href={href}
            className="flex min-h-[60px] items-center gap-3.5 border-b border-line px-[22px] last:border-b-0 hover:bg-surface-hover [&>svg]:size-[18px]"
          >
            {icon}
            <span className="flex-1 text-sm font-semibold">{t(label)}</span>
            {note ? <span className="text-[13px] text-subtle">{note}</span> : null}
            <ChevronRight aria-hidden className="text-subtle" />
          </Link>
        ))}
      </section>
    </BoardFrame>
  );
}
