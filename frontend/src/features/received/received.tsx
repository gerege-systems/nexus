"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «AI-аас ирсэн»: what Claude, ChatGPT or Gemini sent at the person's word
// (POST /api/v1/mcp, tool send_to_nexus), and how to connect one.

import { Badge, Button, Card, CardContent, ErrorState, Skeleton } from "@gerege-systems/ui";
import { ArrowUpRight, Bell, Check, ChevronRight, Copy, Inbox, Link2, MessageSquare, Plug, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatMoment } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";
import { receivedApi, type Received } from "./api";
import { renderMarkdown, withoutTitle } from "./markdown";
import "./received.css";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {label}
    </Button>
  );
}

// Each assistant's mark: its initial on a tone of its own, so a row says where it came from at a glance.
const SOURCES = [
  { key: "claude", name: "Claude", tone: "bg-warning-soft text-warning" },
  { key: "chatgpt", name: "ChatGPT", tone: "bg-success-soft text-success" },
  { key: "gemini", name: "Gemini", tone: "bg-accent-soft text-accent" },
] as const;

function SourceMark({ source, size = "md" }: { source: string; size?: "md" | "lg" }) {
  const s = SOURCES.find((x) => source.toLowerCase().includes(x.key));
  const box = size === "lg" ? "size-10 text-base" : "size-9 text-sm";
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-extrabold ${box} ${s?.tone ?? "bg-background-muted text-muted-foreground"}`}
    >
      {(s?.name ?? source).charAt(0).toUpperCase()}
    </span>
  );
}

// How to add this deployment to an assistant: one address, three apps.
function Connect() {
  const { t } = useI18n();
  const fallback = typeof window === "undefined" ? "" : `${window.location.origin}/api/v1/mcp`;
  const connect = useResource(() => receivedApi.connectUrl().catch(() => ""), { initial: "" });
  const url = connect.data || fallback;
  const how = { claude: t("home.received.claude"), chatgpt: t("home.received.chatgpt"), gemini: t("home.received.gemini") };
  return (
    <Card>
      <CardContent className="grid gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <Plug className="size-5" />
            </span>
            <div className="grid min-w-0 gap-0.5">
              <b className="text-base">{t("home.received.connect")}</b>
              <p className="text-sm text-muted-foreground">{t("home.received.connect_d")}</p>
            </div>
          </div>
          <Link href="/assistants" className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
            {t("home.received.guide")} <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="flex items-center gap-2 rounded-xl border bg-background-muted py-1.5 pl-4 pr-1.5">
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <code className="min-w-0 flex-1 truncate font-mono text-sm text-foreground" title={url}>
            {url}
          </code>
          <CopyButton text={url} label={t("home.received.copy")} />
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          {SOURCES.map((s) => (
            <li key={s.key} className="grid content-start gap-3 rounded-xl border p-4">
              <span className="flex items-center gap-2.5">
                <SourceMark source={s.key} />
                <b>{s.key === "gemini" ? "Gemini CLI" : s.name}</b>
              </span>
              <p className="text-sm leading-relaxed text-muted-foreground">{how[s.key]}</p>
            </li>
          ))}
        </ul>
        <p className="flex items-start gap-2.5 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-subtle-foreground">
          <Bell className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("home.received.then")}
        </p>
      </CardContent>
    </Card>
  );
}

export function ReceivedList() {
  const { t } = useI18n();
  const list = useResource(() => receivedApi.list(), { initial: null as { items: Received[] } | null });
  const items = list.data?.items ?? [];
  return (
    <div className="grid gap-4">
      <PageHeader icon={<MessageSquare />} title={t("home.received.title")} subtitle={t("home.received.subtitle")} />
      {list.failed ? (
        <ErrorState variant="generic" onRetry={() => void list.reload()} />
      ) : !list.data ? (
        <Skeleton variant="card" className="h-40" />
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="grid justify-items-center gap-3 px-5 py-10 text-center">
            <span aria-hidden className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
              <Inbox className="size-6" />
            </span>
            <p className="text-sm text-muted-foreground">{t("home.received.empty")}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="grid p-1.5">
            {items.map((item) => (
              <Link
                key={item.id}
                href={`/account/received/${item.id}`}
                className="group flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-background-muted"
              >
                <SourceMark source={item.source} size="lg" />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className={`truncate ${item.read_at ? "font-medium" : "font-bold"}`}>{item.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.source} · {formatMoment(item.created_at)}
                  </span>
                </span>
                {item.read_at ? null : <Badge>{t("home.received.new")}</Badge>}
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
      <Connect />
    </div>
  );
}

export function ReceivedItem({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const item = useResource(() => receivedApi.get(id), { initial: null as Received | null });
  if (item.failed) return <ErrorState variant="generic" onRetry={() => void item.reload()} />;
  if (!item.data) return <Skeleton variant="card" className="h-64" />;
  const { title, source, created_at, body = "" } = item.data;
  return (
    <div className="grid gap-4">
      <PageHeader
        icon={<MessageSquare />}
        title={title}
        subtitle={`${source} · ${formatMoment(created_at)}`}
        actions={
          <>
            <CopyButton text={body} label={t("home.received.copy")} />
            <Button variant="outline" size="sm" onClick={() => void receivedApi.remove(id).then(() => router.push("/account/received"))}>
              <Trash2 className="size-4" aria-hidden /> {t("home.received.delete")}
            </Button>
          </>
        }
      />
      <Card>
        <CardContent className="p-5">
          {/* Escaped and link-checked in markdown.ts. */}
          <div className="received-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(withoutTitle(body, title)) }} />
        </CardContent>
      </Card>
      <Link href="/account/received" className="text-sm">
        ← {t("home.received.back")}
      </Link>
    </div>
  );
}
