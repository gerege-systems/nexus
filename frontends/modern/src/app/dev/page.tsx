"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppWindow, Bell, BookOpen, FileSignature } from "lucide-react";

import { RelativeTime } from "@/components/ui/relative-time";
import { api, type MyNotification } from "@/shell/api";
import { request } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useDeveloper } from "@/features/dev/developer-console";
import { Cards, DevPage, DevSide, Label, Notice, SideAction, SideInfo, SideTitle, Table, Tiles } from "@/features/dev/dev-kit";

type Receipt = { id: string; status: string };

export default function DeveloperOverview() {
  const { t } = useI18n();
  const router = useRouter();
  const me = useDeveloper();
  const [clients, setClients] = useState<number | null>(null);
  const [applications, setApplications] = useState<number | null>(null);
  const [issuer, setIssuer] = useState("");
  const [notices, setNotices] = useState<MyNotification[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getSSOClients()
      .then((list) => setClients(list.length))
      .catch((e: Error) => setError(describeError(e, t)));
    request<Receipt[]>("/me/rp-applications")
      .then((list) => setApplications(list.length))
      .catch(() => setApplications(0));
    api
      .getSSOClientEndpoints()
      .then((ep) => setIssuer(ep.issuer || ""))
      .catch(() => {});
    api
      .getMyNotifications("")
      .then((page) => setNotices(page.items))
      .catch(() => {});
  }, [t]);

  const unread = notices.filter((n) => !n.read_at).length;

  return (
    <DevPage path="/dev" title={t("developer.overview.welcome", { name: me?.name || me?.email || "" })} sub={t("developer.overview.lead")}>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Tiles
        items={[
          { value: clients ?? "…", label: t("developer.overview.clients") },
          { value: applications ?? "…", label: t("developer.overview.applications") },
          { value: issuer || "…", label: t("developer.overview.issuer"), mono: true },
        ]}
      />
      <Label>{t("developer.overview.quick")}</Label>
      <Cards
        items={[
          {
            icon: <AppWindow />,
            tone: "green",
            title: t("developer.overview.new_app"),
            text: t("developer.overview.new_app_text"),
            href: "/dev/apps",
          },
          {
            icon: <FileSignature />,
            tone: "blue",
            title: t("developer.overview.apply_ca"),
            text: t("developer.overview.apply_ca_text"),
            href: "/dev/ca",
          },
          {
            icon: <BookOpen />,
            tone: "amber",
            title: t("developer.overview.read_docs"),
            text: t("developer.overview.read_docs_text"),
            href: "/dev/docs",
          },
        ]}
      />
      <Label note={t("developer.inbox.unread", { n: unread })}>{t("developer.overview.latest")}</Label>
      <Table
        cols={[t("developer.inbox.col_notice"), undefined, t("developer.inbox.col_when"), ""]}
        rows={notices.slice(0, 2).map((n) => ({
          id: n.id,
          mark: <Bell className="size-4" aria-hidden />,
          tone: "amber",
          title: n.title,
          sub: n.body,
          c3: <RelativeTime date={n.created_at} />,
          pill: n.read_at ? { tone: "gray", label: t("developer.inbox.read") } : { tone: "amber", label: t("developer.inbox.new") },
        }))}
        onPick={() => router.push("/dev/inbox")}
        empty={t("web.notifications.empty")}
      />
      <DevSide>
        <SideTitle title={me?.tenant_name || "—"} sub={t("developer.overview.ws_sub")} />
        <SideInfo rows={[[t("developer.overview.issuer"), issuer || "…"]]} />
        <SideAction href="/dev/workspace">{t("developer.overview.switch_ws")}</SideAction>
      </DevSide>
    </DevPage>
  );
}
