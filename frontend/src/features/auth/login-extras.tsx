"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The sign-in page's two boxes under the way in (app/(auth)/login): a mailed
// code typed here, and the word to newcomers.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketCheck, UserPlus } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { handCode } from "@/features/auth/redeem-code";

/** «Урилга эсвэл сэргээх код ирсэн үү?»: the code typed here, spent on the next page (src/features/auth/redeem-code). */
export function CodeBox() {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <form
      className="tone-amber mt-2 flex flex-col gap-2.5 rounded-[18px] border border-[var(--tone-line)] bg-[#fff8ec] p-3.5 max-lg:gap-3 max-lg:rounded-[20px] max-lg:p-4 dark:bg-[var(--tone-soft)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) handCode(code.trim());
        router.push("/login/set-password");
      }}
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[var(--tone-fg)] [&>svg]:size-4">
          <TicketCheck />
        </span>
        <b className="text-sm text-[#7a4700] dark:text-[var(--tone-ink)]">{t("auth.action.have_code")}</b>
      </span>
      <span className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label={t("auth.field.code")}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="one-time-code"
          maxLength={24}
          className="h-10 min-w-0 flex-1 rounded-full border max-lg:h-12 max-lg:rounded-[14px] max-lg:text-[15px] border-[var(--tone-line)] bg-surface px-3.5 font-mono text-sm text-foreground outline-none placeholder:text-[#c9b38a] focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          className="motion-press h-10 shrink-0 rounded-full border border-[var(--tone-line)] bg-surface px-4 max-lg:h-12 max-lg:rounded-[14px] max-lg:px-[18px] text-sm font-bold text-[var(--tone-ink)]"
        >
          {t("auth.frame.enter")}
        </button>
      </span>
    </form>
  );
}

/** «Шинэ хэрэглэгч үү?»: there is no sign-up here — e-ID and a request to join, or an invitation. */
export function Newcomer() {
  const { t } = useI18n();
  return (
    <div className="tone-blue flex items-center gap-3 rounded-[18px] border border-[var(--tone-line)] bg-[#f6f8ff] px-4 py-3.5 max-lg:rounded-[20px] dark:bg-[var(--tone-soft)]">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-surface text-[var(--tone-fg)] [&>svg]:size-[18px]"
      >
        <UserPlus />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-sm text-foreground">{t("auth.frame.new_t")}</b>
        <span className="text-xs leading-[1.45] text-subtle">{t("auth.frame.new_d")}</span>
      </span>
    </div>
  );
}
