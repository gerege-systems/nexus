"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «AI-аас ирсэн»: what Claude, ChatGPT or Gemini sent at the person's word
// (POST /api/v1/mcp, tool send_to_nexus), and how to connect one.

import { Badge, Button, Card, CardContent, ErrorState, Skeleton } from "@gerege-systems/ui";
import { ArrowUpRight, Bell, Check, Copy, Link2, MessageSquare, Plug, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatMoment } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { MessagesHead, MessagesShell, rowClass } from "@/shared/messages-shell";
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

/** One item, read where it opens: its text as the assistant wrote it, to copy or delete. */
function ReceivedDetail({ id, onBack, onRemoved }: { id: string; onBack: () => void; onRemoved: () => void }) {
  const { t } = useI18n();
  const item = useResource(() => receivedApi.get(id), { initial: null as Received | null });
  if (item.failed) return <ErrorState variant="generic" onRetry={() => void item.reload()} />;
  if (!item.data) return <Skeleton variant="card" className="m-6 h-64" />;
  const { title, source, created_at, body = "" } = item.data;
  return (
    <>
      <MessagesHead
        mark={<SourceMark source={source} size="lg" />}
        title={title}
        sub={`${source} · ${formatMoment(created_at)}`}
        onBack={onBack}
        end={
          <span className="flex gap-2">
            <CopyButton text={body} label={t("home.received.copy")} />
            <Button variant="outline" size="sm" onClick={() => void receivedApi.remove(id).then(onRemoved)}>
              <Trash2 className="size-4" aria-hidden /> {t("home.received.delete")}
            </Button>
          </span>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
        {/* Escaped and link-checked in markdown.ts. */}
        <div
          className="received-md max-w-[720px] rounded-[14px] border border-line bg-surface p-6"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(withoutTitle(body, title)) }}
        />
      </div>
    </>
  );
}

/** «AI-аас ирсэн» in «Мессеж»'s frame: what came on the left, and the way to connect an assistant at its foot. */
export function ReceivedList() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  // An item's id, or "connect": how to add this deployment to an assistant — what shows when nothing is picked.
  const [picked, setPicked] = useState("");
  const list = useResource(() => receivedApi.list(), { initial: null as { items: Received[] } | null });
  const items = list.data?.items ?? [];
  const needle = query.trim().toLowerCase();
  const shown = items.filter((item) => !needle || `${item.title} ${item.source}`.toLowerCase().includes(needle));
  const open = items.find((item) => item.id === picked);
  return (
    <MessagesShell
      home
      label={t("home.received.title")}
      search={query}
      onSearch={setQuery}
      showDetail={!!picked}
      list={
        <div className="flex min-h-full flex-col">
          {list.failed ? (
            <ErrorState variant="generic" onRetry={() => void list.reload()} />
          ) : !list.data ? (
            <Skeleton variant="card" className="h-32" />
          ) : shown.length === 0 ? (
            <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("home.received.empty")}</p>
          ) : (
            shown.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPicked(item.id)}
                aria-current={item.id === picked || undefined}
                className={rowClass(item.id === picked)}
              >
                <SourceMark source={item.source} size="lg" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <b className={`truncate text-sm ${item.read_at ? "font-medium" : "font-bold"}`}>{item.title}</b>
                    {item.read_at ? null : <Badge>{t("home.received.new")}</Badge>}
                  </span>
                  <span className="text-[13px] text-subtle">
                    {item.source} · {formatMoment(item.created_at)}
                  </span>
                </span>
              </button>
            ))
          )}
          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={() => setPicked("connect")}
              aria-current={picked === "connect" || undefined}
              className={rowClass(picked === "connect" || !picked)}
            >
              <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-accent-soft text-accent">
                <Plug className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-sm font-semibold">{t("home.received.connect")}</b>
                <span className="text-xs text-subtle">Claude, ChatGPT, Gemini CLI</span>
              </span>
            </button>
          </div>
        </div>
      }
      detail={
        open ? (
          <ReceivedDetail
            key={open.id}
            id={open.id}
            onBack={() => setPicked("")}
            onRemoved={() => {
              setPicked("");
              void list.reload();
            }}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
            <Connect />
          </div>
        )
      }
    />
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => void receivedApi.remove(id).then(() => router.push("/account/messages/received"))}
            >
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
      <Link href="/account/messages/received" className="text-sm">
        ← {t("home.received.back")}
      </Link>
    </div>
  );
}
