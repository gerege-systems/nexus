"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Анхаарах»'s middle and «Одоо» (esign's console, c1, c2, c6): the row picked on the left (/cp?at=<id>) — one plain
// sentence, then the facts — and beside it the one main button, or «Хийх зүйл алга» said plainly. A decision: approve
// as the main button, refuse under it in red (the reason asked in a popup, c5). Once decided, the next row opens by
// itself. What the operator's role may not do is not drawn.

import { useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { cp } from "../api";
import { useMay } from "../capabilities";
import type { Subject } from "./attention-data";
import { rowOf } from "./attention-rows";
import { useAttentionList } from "./context";
import { useHealthView } from "./health-view";
import { Facts, MainButton, MidHead, Now, NowCard, ReasonDialog, RedLink, Sentence, ago, before, k, type T } from "./kit";

export type View = { title: string; sub: string; sentence: ReactNode; facts: ReactNode; now: ReactNode };

/** Someone else's to decide: said plainly, no button. */
export const othersDecide = (t: T) => <NowCard tone="calm" title={t(k("cp.x.others_decide"))} text={t(k("cp.x.others_decide_text"))} />;

function useView(s: Subject, done: () => Promise<void>): View {
  const { t } = useI18n();
  const may = useMay();
  const { health } = useAttentionList();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [refusing, setRefusing] = useState(false);
  const healthView = useHealthView(s, health, done);
  const act = async (run: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await run();
      await done();
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };
  const err = error ? (
    <p role="alert" className="m-0 text-[length:var(--t-14)] text-[var(--c-red)]">
      {error}
    </p>
  ) : null;
  const row = rowOf(t, s, health);
  const turn = t(k("cp.x.your_turn"));

  switch (s.kind) {
    case "rp": {
      const a = s.ref;
      return {
        title: row.name,
        sub: t(k("cp.x.rp_sub"), { who: a.org_name }),
        sentence: t(k("cp.x.rp_sentence"), { who: a.org_name }),
        facts: (
          <Facts
            rows={[
              { k: t(k("cp.x.f_org")), v: `${a.org_name} · ${t(k("cp.x.register"))} ${a.org_register}` },
              { k: t(k("cp.x.f_contact")), v: [a.contact_name, a.contact_email, a.contact_phone].filter(Boolean).join(" · ") },
              ...(a.website ? [{ k: t(k("cp.x.f_website")), v: a.website }] : []),
              ...(a.purpose ? [{ k: t(k("cp.x.f_purpose")), v: a.purpose }] : []),
              ...(a.callback_hosts ? [{ k: t(k("cp.x.f_callback")), v: a.callback_hosts }] : []),
              ...(a.cert_subject ? [{ k: t(k("cp.x.f_cert")), v: a.cert_subject }] : []),
              ...(a.note ? [{ k: t(k("cp.x.f_note")), v: a.note }] : []),
            ]}
          />
        ),
        now: may("tenant.create") ? (
          <>
            <NowCard eyebrow={turn} title={t(k("cp.x.approve_q"))} text={t(k("cp.x.rp_seen"))}>
              <Field className="mt-2">
                <FieldLabel htmlFor="cpx-note">{t(k("cp.x.note_optional"))}</FieldLabel>
                <Textarea id="cpx-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </NowCard>
            {err}
            <MainButton
              label={t(k("cp.x.approve"))}
              note={t(k("cp.x.next_opens"))}
              busy={busy}
              onClick={() => void act(() => cp.decideRPApplication(a.id, "APPROVED", note.trim()))}
            />
            <RedLink onClick={() => setRefusing(true)}>{t(k("cp.x.decline"))}</RedLink>
            {refusing ? (
              <ReasonDialog
                title={t(k("cp.x.decline_q"), { who: a.org_name })}
                text={t(k("cp.x.rp_decline_text"))}
                yes={t(k("cp.x.decline"))}
                onYes={(reason) => cp.decideRPApplication(a.id, "REJECTED", reason).then(done)}
                onClose={() => setRefusing(false)}
              />
            ) : null}
          </>
        ) : (
          othersDecide(t)
        ),
      };
    }
    case "alert": {
      const a = s.ref;
      return {
        title: a.summary || a.name,
        sub: `${a.name} · ${t(k("cp.x.started"), { n: before(t, a.starts_at) })}`,
        sentence: a.summary || a.name,
        facts: (
          <Facts
            rows={[
              { k: t(k("cp.x.f_alert")), v: a.name },
              { k: t(k("cp.x.f_severity")), v: a.severity },
              { k: t(k("cp.x.f_since")), v: formatMoment(a.starts_at) },
            ]}
          />
        ),
        now: a.runbook ? (
          <>
            <NowCard eyebrow={turn} title={t(k("cp.x.alert_do"))} text={t(k("cp.x.alert_runbook"))} />
            <MainButton label={t(k("cp.x.open_runbook"))} note={t(k("cp.x.open_runbook_note"))} href={a.runbook} />
          </>
        ) : (
          <NowCard eyebrow={turn} title={t(k("cp.x.nothing"))} text={t(k("cp.x.alert_clears"))} />
        ),
      };
    }
    case "start": {
      const l = s.ref;
      const left = l.items.filter((i) => i.required && !i.done);
      const first = left[0];
      const label = (id: string) => t(k(`cp.start.${id}`));
      const detail = (i: (typeof l.items)[number]) => t(k(i.done ? `cp.start.${i.id}_done` : `cp.start.${i.id}_${i.detail || "todo"}`));
      const where = first?.id === "organisation" ? "/cp/tenants" : first?.id === "system" ? "" : "/cp/config";
      return {
        title: row.name,
        sub: t(k("cp.x.start_sub")),
        sentence: left.length ? t(k("cp.x.start_sentence"), { n: String(left.length) }) : t(k("cp.x.start_sentence_ready")),
        facts: (
          <Facts
            rows={l.items.map((i) => ({
              key: i.id,
              k: label(i.id) + (i.required ? "" : ` · ${t(k("cp.start.recommended"))}`),
              v: detail(i),
              v2: "",
              tone: i.done ? "g" : i.required ? "y" : "n",
            }))}
          />
        ),
        now: first ? (
          <>
            <NowCard eyebrow={turn} title={label(first.id)} text={detail(first)} />
            {where ? (
              <MainButton
                label={t(k("cp.x.go_do"))}
                note={t(k(where === "/cp/config" ? "cp.x.in_settings" : "cp.x.in_orgs"))}
                href={where}
              />
            ) : null}
          </>
        ) : may("settings.write") ? (
          <>
            <NowCard eyebrow={turn} title={t(k("cp.start.launch"))} text={t(k("cp.start.launch_detail"))} />
            {err}
            <MainButton
              label={t(k("cp.start.launch"))}
              note={t(k("cp.x.next_opens"))}
              busy={busy}
              onClick={() => void act(() => cp.setSetting("platform.launched", "true"))}
            />
          </>
        ) : (
          othersDecide(t)
        ),
      };
    }
    case "package": {
      const p = s.ref;
      const failed = p.status === "FAILED";
      return {
        title: row.name,
        sub: `${p.slug} · ${ago(t, p.updated_at)}`,
        sentence: t(k(failed ? "cp.x.pkg_failed_sentence" : "cp.x.pkg_held_sentence"), {
          v: failed ? p.failed_version : p.desired_version,
        }),
        facts: (
          <Facts
            rows={[
              { k: t(k("cp.x.f_running")), v: p.running_version || "—" },
              { k: t(k("cp.x.f_wanted")), v: p.desired_version || "—" },
              ...(p.last_error ? [{ k: t(k("cp.x.f_error")), v: p.last_error }] : []),
            ]}
          />
        ),
        now: may("settings.write") ? (
          <>
            <NowCard eyebrow={turn} title={t(k(failed ? "cp.x.retry_q" : "cp.x.approve_q"))} text={t(k("cp.x.audit_kept"))} />
            {err}
            <MainButton
              label={failed ? t(k("cp.x.retry")) : t(k("cp.x.approve_version"), { v: p.desired_version })}
              note={t(k("cp.x.next_opens"))}
              busy={busy}
              onClick={() => void act(() => (failed ? cp.retryPackage(p.app_id) : cp.approvePackage(p.app_id)))}
            />
          </>
        ) : (
          othersDecide(t)
        ),
      };
    }
    case "update": {
      const u = s.ref;
      return {
        title: row.name,
        sub: ago(t, u.created_at),
        sentence: t(k("cp.x.update_sentence"), { title: u.title }),
        facts: (
          <Facts
            rows={[
              { k: t(k("cp.x.f_checks")), v: u.ci },
              ...u.commits.slice(0, 8).map((c) => ({ key: c.sha, k: c.sha.slice(0, 7), v: c.subject })),
            ]}
          />
        ),
        now: (
          <>
            <NowCard eyebrow={turn} title={t(k("cp.x.update_q"))} text={t(k("cp.x.update_where"))} />
            <MainButton label={t(k("cp.x.update_open"))} note={t(k("cp.x.in_settings"))} href="/cp/ops/updates" />
          </>
        ),
      };
    }
    case "health":
      return healthView;
  }
}

/** One subject, in the middle and in «Одоо». */
function Picked({ s }: { s: Subject }) {
  const router = useRouter();
  const { reload } = useAttentionList();
  const v = useView(s, async () => {
    await reload();
    router.replace("/cp", { scroll: false });
  });
  return (
    <>
      <MidHead title={v.title} sub={v.sub} />
      {v.sentence ? <Sentence>{v.sentence}</Sentence> : null}
      {v.facts}
      <Now>{v.now}</Now>
    </>
  );
}

/** /cp: the subject asked for (?at=), else the most urgent, else the first normal part (c6). */
export function AttentionPage() {
  const a = useAttentionList();
  const at = useSearchParams().get("at");
  const shown = [...a.open, ...a.normal].find((s) => s.id === at) ?? a.open[0] ?? a.normal[0];
  return shown ? <Picked key={shown.id} s={shown} /> : null;
}
