"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «AI-аас ирсэн»: what Claude, ChatGPT or Gemini sent at the person's word
// (POST /api/v1/mcp, tool send_to_nexus), and how to connect one.

import { Badge, Button, Card, CardContent, ErrorState, Skeleton } from "@gerege-systems/ui";
import { Check, Copy, MessageSquare, Trash2 } from "lucide-react";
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

// How to add this deployment to an assistant: one address, three apps.
function Connect() {
  const { t } = useI18n();
  const fallback = typeof window === "undefined" ? "" : `${window.location.origin}/api/v1/mcp`;
  const connect = useResource(() => receivedApi.connectUrl().catch(() => ""), { initial: "" });
  const url = connect.data || fallback;
  return (
    <Card>
      <CardContent className="grid gap-4 p-5">
        <div className="grid gap-1">
          <b>{t("home.received.connect")}</b>
          <p className="text-sm text-muted-foreground">{t("home.received.connect_d")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 break-all font-mono text-sm text-foreground">{url}</p>
          <CopyButton text={url} label={t("home.received.copy")} />
        </div>
        <ul className="grid gap-2 text-sm">
          <li>
            <b>Claude</b> — {t("home.received.claude")}
          </li>
          <li>
            <b>ChatGPT</b> — {t("home.received.chatgpt")}
          </li>
          <li>
            <b>Gemini</b> — {t("home.received.gemini")}
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">{t("home.received.then")}</p>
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
        <p className="text-sm text-muted-foreground">{t("home.received.empty")}</p>
      ) : (
        <Card>
          <CardContent className="grid p-0">
            {items.map((item) => (
              <Link
                key={item.id}
                href={`/account/received/${item.id}`}
                className="flex items-center gap-3 border-b px-5 py-3 text-foreground last:border-b-0 hover:bg-background-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${item.read_at ? "" : "font-bold"}`}>{item.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.source} · {formatMoment(item.created_at)}
                  </span>
                </span>
                {item.read_at ? null : <Badge>{t("home.received.new")}</Badge>}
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
