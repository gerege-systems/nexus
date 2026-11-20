"use client";

/**
 * «Баталгаажуулалт» of the person's settings (/board/settings/verify), drawn by the board. «Профайл» and
 * «Мэдээлэл ба хуваалцалт» are the core's own screens (app/(board)/board/settings).
 */

import React from "react";

import { EmailRow } from "@/portals/me/profile/email-row";
import { PhoneRow } from "@/portals/me/profile/phone-row";
import { useI18n } from "@/shared/i18n";

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="m-0 pb-1 text-[28px] font-extrabold tracking-[-0.02em]">{children}</h1>;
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
