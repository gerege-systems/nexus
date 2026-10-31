"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Демо хүсэлт» (/account/demo): the request model's test service (backend
// workspace/demo, docs/REQUESTS.md). A citizen asks an organisation for a
// certificate, an appointment or with a complaint; whoever answers the
// organisation's requests takes each one up, accepts, declines or finishes it
// with an answer; an organisation asks one of its members for consent, who
// answers here. Every step goes through the real machinery, so «Хүсэлт» on
// both sides and the bell show it as they would any app's.

import { useEffect, useState } from "react";
import { FlaskConical, Send } from "lucide-react";

import { Alert, Button, RelativeTime, Skeleton, Textarea, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { demoApi } from "./api";
import { PageHeader } from "@/shell/page-header";
import { isHome } from "@/shell/workspace-kind.mjs";
import { requestState } from "@/shared/request-table";

type Row = Awaited<ReturnType<typeof demoApi.requests>>["requests"][number];

const KINDS = ["certificate", "appointment", "complaint"] as const;

export function DemoRequests() {
  const { t } = useI18n();
  const { me, can } = useAccess();
  const org = !isHome({ kind: me?.workspace_kind });
  const mayDecide = org && can("join_requests.manage");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [kind, setKind] = useState<string>("certificate");
  const [orgID, setOrgID] = useState("");
  const [body, setBody] = useState("");
  const [person, setPerson] = useState("");
  const [askBody, setAskBody] = useState("");
  const [focus, setFocus] = useState("");

  // Installed by the person in their home: without it the person's side refuses (403).
  const [installed, setInstalled] = useState(true);
  const orgs = useResource(async () => (await demoApi.organisations().catch(() => ({ organisations: [] }))).organisations, {
    initial: [] as { id: string; name: string }[],
  });
  const rows = useResource(
    async () => {
      const mine = await demoApi.requests().then(
        (r) => r.requests,
        () => {
          setInstalled(false);
          return [] as Row[];
        },
      );
      // The organisation's side, for whoever answers its requests (the app installed in the organisation).
      const theirs = mayDecide ? (await demoApi.orgRequests().catch(() => ({ requests: [] as Row[] }))).requests : [];
      // Whom it may ask: registered people it knows, never an address typed in.
      const people = mayDecide ? (await demoApi.people().catch(() => ({ people: [] }))).people : [];
      return { mine, theirs, people };
    },
    { initial: { mine: [] as Row[], theirs: [] as Row[], people: [] as { id: string; name: string; email: string }[] } },
  );
  // ?kind= from «Үйлчилгээ», ?ask= or ?id= from «Хүсэлт»: what to start with, what to point at.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (KINDS.includes(params.get("kind") as (typeof KINDS)[number])) setKind(params.get("kind")!);
    setFocus(params.get("ask") || params.get("id") || "");
  }, []);
  // Whose rows these are follows the workspace.
  const { reload } = rows;
  useEffect(() => void reload(), [org, mayDecide, reload]);

  const act = async (run: () => Promise<unknown>, done: string) => {
    setMessage(null);
    try {
      await run();
      setMessage({ ok: true, text: done });
      await rows.reload();
    } catch (error) {
      setMessage({ ok: false, text: describeError(error, t) });
    }
  };

  if (rows.loading && !rows.data.mine.length) return <Skeleton variant="card" className="h-64" />;
  if (!installed) return <Alert variant="info">{t("web.demo.install")}</Alert>;

  const incoming = rows.data.theirs.filter((r) => r.direction === "to_org");
  const orgSent = rows.data.theirs.filter((r) => r.direction === "to_person");
  const toMe = rows.data.mine.filter((r) => r.direction === "to_person");
  const mine = rows.data.mine.filter((r) => r.direction === "to_org");

  // One request's own page (?id= from «Хүсэлт», ?ask= from the bell): read it and decide it here.
  if (focus) {
    const ours = rows.data.theirs.find((r) => r.id === focus);
    const own = rows.data.mine.find((r) => r.id === focus);
    const row = ours ?? own;
    return (
      <div className="flex w-full max-w-3xl flex-col gap-4">
        <a href="/account/demo" className="text-sm font-semibold text-accent">
          ← {t("web.demo.all")}
        </a>
        {message ? (
          <Alert variant={message.ok ? "success" : "danger"} live>
            {message.text}
          </Alert>
        ) : null}
        {!row ? (
          <Alert variant="info">{t("web.demo.not_here")}</Alert>
        ) : (
          <List
            title={t(`web.demo.kind.${row.kind}` as TranslationKey)}
            rows={[row]}
            focus=""
            party={(r) => (ours ? r.person_name : r.org_name)}
          >
            {(r) =>
              ours && mayDecide && r.direction === "to_org" && (r.status === "PENDING" || r.status === "IN_PROGRESS") ? (
                <Decide row={r} onDecide={(status, answer) => void act(() => demoApi.decide(r.id, status, answer), t("web.demo.saved"))} />
              ) : !ours && r.direction === "to_person" && r.status === "PENDING" ? (
                <span className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void act(() => demoApi.answer(r.id, false, ""), t("web.demo.saved"))}>
                    {t("web.demo.decline")}
                  </Button>
                  <Button size="sm" onClick={() => void act(() => demoApi.answer(r.id, true, ""), t("web.demo.saved"))}>
                    {t("web.demo.accept")}
                  </Button>
                </span>
              ) : null
            }
          </List>
        )}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        icon={<FlaskConical className="size-6 text-accent" aria-hidden />}
        title={t("web.demo.title")}
        subtitle={t("web.demo.sub")}
      />
      {message ? (
        <Alert variant={message.ok ? "success" : "danger"} live>
          {message.text}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* A citizen asks an organisation. */}
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-base font-extrabold">{t("web.demo.citizen")}</h2>
          <div role="radiogroup" aria-label={t("web.demo.citizen")} className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "h-9 rounded-lg border px-3 text-[13px] font-semibold",
                  kind === k ? "border-accent/40 bg-accent-soft text-accent-subtle-foreground" : "border-line text-foreground",
                )}
              >
                {t(`web.demo.kind.${k}` as TranslationKey)}
              </button>
            ))}
          </div>
          <p className="m-0 text-xs text-muted">{t(`web.demo.desc.${kind}` as TranslationKey)}</p>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t("web.demo.pick_org")}
            <select
              value={orgID}
              onChange={(e) => setOrgID(e.target.value)}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-foreground"
            >
              <option value="">—</option>
              {orgs.data.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <Textarea label={t("web.demo.body")} rows={2} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
          <Button
            leadingIcon={<Send />}
            disabled={!orgID}
            className="self-start"
            onClick={() =>
              void act(async () => {
                await demoApi.ask({ kind, org_id: orgID, body });
                setBody("");
              }, t("web.demo.sent"))
            }
          >
            {t("web.demo.send")}
          </Button>
        </section>

        {/* An organisation asks one of its members. */}
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-base font-extrabold">{t("web.demo.org")}</h2>
          <p className="m-0 text-xs text-muted">{t("web.demo.desc.consent")}</p>
          {mayDecide ? (
            <>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                {t("web.demo.person")}
                <select
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-foreground"
                >
                  <option value="">—</option>
                  {rows.data.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.email && p.email !== p.name ? ` · ${p.email}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <Textarea label={t("web.demo.body")} rows={2} maxLength={1000} value={askBody} onChange={(e) => setAskBody(e.target.value)} />
              <Button
                leadingIcon={<Send />}
                disabled={!person || !askBody.trim()}
                className="self-start"
                onClick={() =>
                  void act(async () => {
                    await demoApi.askPerson(person, askBody);
                    setAskBody("");
                  }, t("web.demo.sent"))
                }
              >
                {t("web.demo.send")}
              </Button>
            </>
          ) : (
            <p className="m-0 rounded-xl bg-background-subtle px-3 py-2.5 text-xs text-muted">{t("web.demo.org_only")}</p>
          )}
        </section>
      </div>

      {mayDecide ? (
        <List title={t("web.demo.incoming")} rows={incoming} focus={focus} party={(r) => r.person_name}>
          {(r) =>
            r.status === "PENDING" || r.status === "IN_PROGRESS" ? (
              <Decide row={r} onDecide={(status, answer) => void act(() => demoApi.decide(r.id, status, answer), t("web.demo.sent"))} />
            ) : null
          }
        </List>
      ) : null}
      <List title={t("web.demo.to_me")} rows={toMe} focus={focus} party={(r) => r.org_name}>
        {(r) =>
          r.status === "PENDING" ? (
            <span className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => void act(() => demoApi.answer(r.id, false, ""), t("web.demo.sent"))}>
                {t("web.demo.decline")}
              </Button>
              <Button size="sm" onClick={() => void act(() => demoApi.answer(r.id, true, ""), t("web.demo.sent"))}>
                {t("web.demo.accept")}
              </Button>
            </span>
          ) : null
        }
      </List>
      <List title={t("web.demo.mine")} rows={mine} focus={focus} party={(r) => r.org_name} />
      {mayDecide ? <List title={t("web.demo.org_sent")} rows={orgSent} focus={focus} party={(r) => r.person_name} /> : null}
    </div>
  );
}

/** One side's demo requests: what, with whom, where it stands, and what may be done now. */
function List({
  title,
  rows,
  focus,
  party,
  children,
}: {
  title: string;
  rows: Row[];
  focus: string;
  party: (row: Row) => string;
  children?: (row: Row) => React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="overflow-hidden rounded-[20px] border border-line bg-surface">
      <h2 className="m-0 border-b border-line px-5 py-3.5 text-sm font-extrabold">
        {title} <span className="font-mono text-xs text-muted">{rows.length}</span>
      </h2>
      {rows.length === 0 ? <p className="m-0 px-5 py-6 text-center text-sm text-muted">{t("web.demo.none")}</p> : null}
      <ul className="m-0 list-none p-0">
        {rows.map((r) => {
          const { state } = requestState(r.status, t);
          return (
            <li
              key={r.id}
              className={cn("flex flex-col gap-2 border-b border-line px-5 py-3 last:border-b-0", r.id === focus && "bg-accent-soft/50")}
            >
              <span className="flex flex-wrap items-center gap-2">
                <b className="text-sm">{t(`web.demo.kind.${r.kind}` as TranslationKey)}</b>
                <span className="text-xs text-muted">· {party(r)}</span>
                <span
                  className={cn(state.tone, "rounded-full bg-[var(--tone-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--tone-ink)]")}
                >
                  {state.label}
                </span>
                <RelativeTime date={r.updated_at} className="ms-auto text-xs text-subtle" />
              </span>
              {r.body ? <span className="text-sm text-foreground">{r.body}</span> : null}
              {r.answer ? <span className="text-sm text-muted">↳ {r.answer}</span> : null}
              {children?.(r)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Whoever answers the organisation's requests moves one along, with a word for the citizen. */
function Decide({ row, onDecide }: { row: Row; onDecide: (status: string, answer: string) => void }) {
  const { t } = useI18n();
  const [answer, setAnswer] = useState("");
  return (
    <span className="flex flex-wrap items-center gap-2">
      <input
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder={t("web.demo.answer")}
        aria-label={t("web.demo.answer")}
        className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm outline-none"
      />
      {row.status === "PENDING" ? (
        <Button size="sm" variant="outline" onClick={() => onDecide("IN_PROGRESS", answer)}>
          {t("web.demo.take")}
        </Button>
      ) : null}
      <Button size="sm" variant="outline" onClick={() => onDecide("DECLINED", answer)}>
        {t("web.demo.decline")}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDecide("DONE", answer)}>
        {t("web.demo.done")}
      </Button>
      <Button size="sm" onClick={() => onDecide("ACCEPTED", answer)}>
        {t("web.demo.accept")}
      </Button>
    </span>
  );
}
