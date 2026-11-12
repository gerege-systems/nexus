"use client";

/**
 * «Профайл ба e-ID» of the person's settings (/board/settings), drawn by the board (the layout of
 * contract.mn's «Хувийн тохиргоо»): who the person is, their signature, how they sign in, their
 * organisations. «Аюулгүй байдал» is ./me-security.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ShieldCheck } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { EmailRow } from "@/features/profile/email-row";
import { PhoneRow } from "@/features/profile/phone-row";
import type { Profile } from "@/features/profile/types";
import { loadAdopted } from "@/shared/adopted-mark";
import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { initials } from "./frame";
import { PanelRow } from "./report";

const card = "flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-surface p-[22px]";
const field = "flex h-[52px] items-center rounded-[10px] bg-surface-hover px-3.5 text-[15px] font-semibold";
const link = "text-[13px] font-bold text-[var(--board)]";

function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    api.profile().then(
      (p) => setProfile(p as Profile),
      () => {},
    );
  }, []);
  return [profile, setProfile] as const;
}

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="m-0 pb-1 text-[28px] font-extrabold tracking-[-0.02em]">{children}</h1>;
}

export function BoardProfile() {
  const { t, locale } = useI18n();
  const [profile] = useProfile();
  // The signature the person adopted when signing (features/esign/adopt-mark: this tab's session).
  const owner = useAccess().me?.id;
  const [signature, setSignature] = useState("");
  useEffect(() => setSignature(loadAdopted(owner).signature || ""), [owner]);
  const eid = profile?.identities.find((i) => i.kind === "eid");
  const regNo = (eid?.claims?.reg_number as string | undefined) || "";
  const row = (label: string, value: React.ReactNode, action?: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13.5px] font-bold">{label}</span>
      <span className="flex items-center gap-3">
        <span className={cn(field, "min-w-0 flex-1 truncate", !value && "font-medium text-subtle")}>
          {value || t("board.profile.none")}
        </span>
        {action}
      </span>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <Title>{t("board.me.settings.profile")}</Title>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={card}>
          <div className="flex items-center gap-3.5">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--board)_14%,transparent)] text-lg font-extrabold text-[var(--board)]">
              {initials(profile?.name) || "·"}
            </span>
            <span className="flex min-w-0 flex-col gap-1.5">
              <b className="truncate text-lg">{profile?.name || " "}</b>
              <span className="self-start rounded-lg bg-[color-mix(in_srgb,var(--board)_12%,transparent)] px-2.5 py-1 text-[12.5px] font-bold text-[var(--board)]">
                {t(eid ? "board.profile.eid_on" : "board.me.eid_off")}
              </span>
            </span>
          </div>
          {row(t("board.profile.reg"), regNo)}
          {row(
            t("base.field.email"),
            profile?.email.endsWith("identity.invalid") ? "" : profile?.email,
            <Link href="/board/settings/verify" className={link}>
              {t("board.profile.verify")}
            </Link>,
          )}
          {row(
            t("base.field.phone"),
            "",
            <Link href="/board/settings/verify" className={link}>
              {t("board.profile.verify")}
            </Link>,
          )}
          {row(t("board.profile.since"), profile ? new Date(profile.created_at).toLocaleDateString(locale) : "")}
        </section>

        <div className="flex flex-col gap-4">
          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-[17px] font-extrabold">{t("board.me.signature")}</h2>
              <Link href="/account/sign" className={link}>
                {t("board.me.signature_change")}
              </Link>
            </div>
            <div className="grid h-[118px] place-items-center rounded-xl border border-line bg-surface-hover text-[13px] text-subtle">
              {signature ? (
                // eslint-disable-next-line @next/next/no-img-element -- a data URL from this browser
                <img src={signature} alt={t("board.me.signature")} className="max-h-20 max-w-full object-contain" />
              ) : (
                t("board.me.signature_none")
              )}
            </div>
          </section>
          <section className={card}>
            <h2 className="m-0 text-[17px] font-extrabold">{t("board.profile.ways_in")}</h2>
            <div>
              {(profile?.identities ?? []).map((i) => (
                <PanelRow
                  key={`${i.kind}-${i.subject}`}
                  mark={<ShieldCheck aria-hidden className="size-[18px] shrink-0 text-[var(--board)]" />}
                  title={i.kind === "eid" ? "e-ID" : i.provider}
                  line={[i.name, i.email].filter(Boolean).join(" · ")}
                  end={<small className="shrink-0 text-[12px] text-subtle">{relativeDate(i.last_seen_at, "", locale)}</small>}
                />
              ))}
            </div>
          </section>
          <section className={card}>
            <h2 className="m-0 text-[17px] font-extrabold">{t("board.me.my_orgs")}</h2>
            <div>
              {(profile?.organisations ?? []).length === 0 ? (
                <p className="m-0 py-4 text-center text-[13.5px] text-subtle">{t("board.no_org")}</p>
              ) : (
                profile!.organisations.map((o) => (
                  <PanelRow
                    key={o.id}
                    mark={<Building2 aria-hidden className="size-[18px] shrink-0 text-[var(--board)]" />}
                    title={o.name}
                    line={o.slug}
                  />
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** «Баталгаажуулалт»: the phone and the address, each proven by a code; the rows are the core's. */
export function BoardVerify() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-4">
      <Title>{t("board.me.settings.verify")}</Title>
      <div className="flex flex-col gap-4">
        {(
          [
            ["profile.phone.title", "profile.phone.page_sub", <PhoneRow key="r" />],
            ["profile.email.verify_title", "profile.email.page_sub", <EmailRow key="r" onChange={() => undefined} />],
          ] as const
        ).map(([title, sub, row]) => (
          <section key={title} className="flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-line bg-surface">
            <div className="border-b border-line px-[22px] pt-5 pb-3.5">
              <h2 className="m-0 text-[17px] font-extrabold">{t(title)}</h2>
              <p className="m-0 mt-1 text-[12.5px] text-subtle">{t(sub)}</p>
            </div>
            {row}
          </section>
        ))}
      </div>
    </div>
  );
}
