"use client";

import { useEffect, useState } from "react";
import { Bell, Building2 } from "lucide-react";

import { api } from "@/shell/api";
import { signOut } from "@/shell/sign-out";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { useDeveloper } from "@/features/dev/developer-console";
import { Cards, DevPage, DevSide, KV, Label, SideAction, SideTitle } from "@/features/dev/dev-kit";

/** «Миний бүртгэл» on developer.*: who is signed in here (GET /auth/me, read by the frame); /cp/profile is not served on this host. */
export default function DeveloperAccountPage() {
  const { t } = useI18n();
  const brand = useBrand();
  const me = useDeveloper();
  const [unread, setUnread] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    api.getMyUnreadCount().then(
      (r) => setUnread(r.unread),
      () => {},
    );
  }, []);

  const name = me?.name || me?.email || "—";
  return (
    <DevPage path="/dev/account" title={t("developer.account.title")} sub={t("developer.account.subtitle")}>
      <Label>{t("developer.account.block")}</Label>
      <KV
        rows={[
          [t("developer.account.name"), me?.name || "—"],
          [t("developer.account.email"), me?.email || "—"],
          [t("developer.account.workspace"), me?.tenant_name || "—"],
          [t("developer.account.role"), t("developer.role.developer")],
        ]}
      />
      <Cards
        items={[
          {
            icon: <Building2 />,
            tone: "green",
            title: t("developer.account.change_workspace"),
            text: t("developer.account.workspace_text"),
            href: "/dev/workspace",
          },
          {
            icon: <Bell />,
            tone: "blue",
            title: t("developer.section.inbox"),
            text: unread === null ? undefined : t("developer.account.inbox_text", { n: unread }),
            href: "/dev/inbox",
          },
        ]}
      />
      <DevSide>
        <SideTitle title={name} sub={t("developer.account.signed_in", { brand: brand.name })} />
        <SideAction
          tone="danger"
          disabled={leaving}
          onClick={() => {
            setLeaving(true);
            void signOut((href) => window.location.assign(href));
          }}
        >
          {t("cp.action.sign_out")}
        </SideAction>
      </DevSide>
    </DevPage>
  );
}
