"use client";

/**
 * «Тохиргоо» (/board/org/settings): a menu on the left and the part chosen on the right (the layout of
 * contract.mn's settings). The profile, «Мэдээлэл ба хуваалцалт», connections and the API are the core's
 * own screens, handed in by the route; the door is drawn here.
 */

import React, { useEffect, useState } from "react";
import { CreditCard, DoorOpen, HardDrive, IdCard, KeyRound, Landmark, Link2, Users } from "lucide-react";
import { Alert } from "@gerege-systems/ui";

import { JoinDoor } from "@/features/organisation/join-door";
import { describeError } from "@/shared/api/error";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { Organisation } from "@/shared/org-profile";
import { api } from "@/shell/api";
import { useAccess } from "@/shell/permissions";
import { OrgFrame } from "./org";
import { Panel } from "./report";
import { SideMenu } from "./side-menu";

export const ORG_PARTS = ["profile", "details", "door", "access", "billing", "storage", "integrations", "api"] as const;
export type OrgPart = (typeof ORG_PARTS)[number];
type Part = OrgPart;
/** An administrator's alone: the core's screens refuse anybody else, so the menu does not offer them. */
const ADMIN_ONLY: OrgPart[] = ["door", "access", "storage", "integrations", "api"];
/** The menu's groups: the organisation, what it pays for, and its storage and connections. */
const GROUP_OF: Record<OrgPart, TranslationKey> = {
  profile: "board.org",
  details: "board.org",
  access: "board.org",
  door: "board.org",
  billing: "board.settings.g_billing",
  storage: "board.settings.g_dev",
  integrations: "board.settings.g_dev",
  api: "board.settings.g_dev",
};
const partHref = (part: OrgPart) => (part === "profile" ? "/board/org/settings" : `/board/org/settings/${part}`);

/** The part comes from the route; a core screen (people, connections, the API) comes in as children. */
export function SettingsBoard({ part, children }: { part: OrgPart; children?: React.ReactNode }) {
  return <OrgFrame current="manage">{({ atHome }) => (atHome ? null : <Settings part={part}>{children}</Settings>)}</OrgFrame>;
}

function Settings({ part, children }: { part: OrgPart; children?: React.ReactNode }) {
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const [org, setOrg] = useState<Organisation | null>(null);
  const [failure, setFailure] = useState("");

  // The door is the board's own part, and needs the organisation's slug, name and form.
  useEffect(() => {
    if (part !== "door") return;
    api.getOrganisation().then(
      (answer) => setOrg(answer as Organisation),
      (err) => setFailure(describeError(err, t)),
    );
  }, [part, t]);

  const parts: [Part, React.ReactNode, TranslationKey][] = (
    [
      ["profile", <Landmark key="i" />, "board.settings.profile"],
      ["details", <IdCard key="i" />, "details.view.title"],
      ["access", <Users key="i" />, "board.people.title"],
      ["door", <DoorOpen key="i" />, "board.settings.door"],
      ["billing", <CreditCard key="i" />, "board.billing.title"],
      ["storage", <HardDrive key="i" />, "storage.title"],
      ["integrations", <Link2 key="i" />, "web.settings.tab.integrations"],
      ["api", <KeyRound key="i" />, "board.settings.api"],
    ] as [Part, React.ReactNode, TranslationKey][]
  ).filter(([key]) => isAdmin || !ADMIN_ONLY.includes(key));
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
      <SideMenu
        label={t("board.org")}
        note={t("board.settings.aside")}
        current={part}
        items={parts.map(([key, icon, label]) => ({ key, href: partHref(key), icon, label: t(label), group: t(GROUP_OF[key]) }))}
      />
      <div className="flex min-w-0 flex-col gap-4">
        {children}
        {part === "door" ? (
          <>
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.settings.door")}</h1>
            {failure ? <Alert variant="danger">{failure}</Alert> : null}
            {!isAdmin ? (
              <Panel title={t("board.settings.door")} empty={t("base.message.admin_only_edit")} />
            ) : org ? (
              <JoinDoor slug={org.slug} name={org.name} fields={org.join_fields || []} policy={org.join_policy || "on_request"} canManage />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
