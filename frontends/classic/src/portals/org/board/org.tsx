"use client";

/**
 * «Байгууллага» (/board/org): what the organisation waits on the person for.
 *
 * A firm rule: moving between screens never changes the workspace. The session stays where it is;
 * only the account menu's «Ажлын орчин» (./workspace-popup) moves it. An organisation's screen
 * opened from the person's home says so (NoOrg) rather than switching on its own.
 *
 * OrgFrame is the organisation's side of the board — the bar names its sections. Nothing links
 * here any more: an organisation's screens are the shell's (docs/PORTALS.md, step 3).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Spinner, cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { BoardFrame, card, useAsks } from "../../me/board/frame";
import { DashMenu } from "../../me/board/dash-menu";
import { OrgPulse, type Dashboard } from "./pulse";
import { WithMenu } from "../../me/board/side-menu";

export type Section = "todo" | "overview" | "people" | "reports" | "manage" | null;

/** The organisation's side: the bar names its sections (frame.tsx), then the page. */
export function OrgFrame({
  current,
  wide,
  below,
  children,
}: {
  current: Section;
  wide?: boolean;
  below?: React.ReactNode;
  children: (org: { name: string; atHome: boolean; asks: ReturnType<typeof useAsks> }) => React.ReactNode;
}) {
  const { t } = useI18n();
  const { me, isAdmin } = useAccess();
  const asks = useAsks();
  const atHome = !!me && isHome({ kind: me.workspace_kind });

  const name = me?.tenant_name || "";
  const role = t(isAdmin ? "board.role.admin" : "board.role.member");
  return (
    <BoardFrame
      side="org"
      me={me?.name || ""}
      waiting={asks?.length ?? 0}
      wide={wide}
      section={current}
      waitingHere={(asks ?? []).filter((n) => n.sender === name).length}
      sub={!atHome && name ? `${name} · ${role}` : undefined}
      below={below}
    >
      {!me ? <Spinner /> : atHome ? <NoOrg /> : children({ name, atHome, asks })}
    </BoardFrame>
  );
}

export function OrgBoard() {
  return (
    <OrgFrame current="todo">
      {({ name, atHome, asks }) =>
        atHome ? (
          <NoOrg />
        ) : (
          <WithMenu menu={<DashMenu side="org" current="home" />}>
            <Todo name={name} asks={asks} />
          </WithMenu>
        )
      }
    </OrgFrame>
  );
}

function NoOrg() {
  const { t } = useI18n();
  return (
    <div className={cn(card, "flex flex-col items-start gap-3 p-6")}>
      <b className="text-[17px] font-extrabold">{t("board.org.at_home")}</b>
      <p className="m-0 text-sm text-subtle">{t("board.org.at_home_text")}</p>
      <Link
        href="/board/services?g=personal"
        className="flex h-[52px] items-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-bold text-on-accent"
      >
        <Plus aria-hidden className="size-4" />
        {t("board.join")}
      </Link>
    </div>
  );
}

/** The organisation's «Нүүр»: what waits on the person here, with the organisation's pulse (./pulse). */
function Todo({ name, asks }: { name: string; asks: ReturnType<typeof useAsks> }) {
  const { t } = useI18n();
  const [data, setData] = useState<Dashboard | null>(null);
  const here = (asks ?? []).filter((n) => n.sender === name);
  useEffect(() => {
    api.getOrganisationDashboard().then(setData, () => {});
  }, []);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
          {here.length ? t("board.org.waiting", { n: here.length }) : t("board.org.clear")}
        </h1>
        <Link href="/account/sign" className="flex h-[52px] items-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent">
          <Plus aria-hidden className="size-4" />
          {t("board.org.new")}
        </Link>
      </div>
      <OrgPulse name={name} asks={asks} data={data} span="quarter" />
    </>
  );
}
