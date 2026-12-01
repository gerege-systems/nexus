"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Анхаарах»'s health parts (c2, c6): requests, the systems the platform leans on, the server, background jobs,
// backups, the version — one sentence and a row per system in the middle; in «Одоо» what to do, or «Хийх зүйл алга»
// with the way to the charts (Grafana, or the console's own /cp/ops/monitoring). The old screens (/cp, /cp/ops,
// /cp/ops/alerts, /cp/ops/jobs, /cp/ops/backups) are these rows now (next.config.ts redirects).

import { useEffect, useState } from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Segs } from "@/features/monitoring/reports-home";
import { describeError } from "@/shared/api/error";
import { formatDay, formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { cp, type BackupEntry, type Overview } from "../api";
import { useMay } from "../capabilities";
import { jobDetail, jobName } from "../cp-jobs";
import ScheduledReports from "../scheduled-reports";
import { RESTORE_TEST_DAYS, partTone, type Subject } from "./attention-data";
import { rowOf, worstExternal } from "./attention-rows";
import { useMenu } from "./context";
import { menuHrefs } from "./places";
import { Facts, MainButton, NowCard, ago, before, k, pct, sec, type Tone } from "./kit";
import type { View } from "./attention-view";

const daysSince = (at: string | null) => (at ? Math.round((Date.now() - new Date(at).getTime()) / 86_400_000) : null);

const tone3 = (state: string): Tone | undefined => (state === "red" ? "r" : state === "amber" ? "y" : state === "green" ? "g" : undefined);

/** «Хэрэглэгчдэд мэдэгдэх»: Тохиргоо › Зарлал's form, in a popup (one window, one job). */
function AnnounceDialog({ first, onClose }: { first: string; onClose: () => void }) {
  const { t } = useI18n();
  const [kind, setKind] = useState("warning");
  const [title, setTitle] = useState(first);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    try {
      await cp.announce({ kind: kind as "warning", title: title.trim(), body: body.trim() });
      onClose();
    } catch (e) {
      setError(describeError(e, t));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent {...keepTypedInput()} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <DialogTitle>{t(k("cp.x.tell_users"))}</DialogTitle>
          <DialogDescription>{t(k("cp.x.tell_users_note"))}</DialogDescription>
        </div>
        <Segs
          label={t(k("cp.x.kind"))}
          value={kind}
          onChange={setKind}
          options={[
            ["warning", t(k("cp.x.kind_warning"))],
            ["maintenance", t(k("cp.x.kind_maintenance"))],
            ["info", t(k("cp.x.kind_info"))],
          ]}
        />
        <Field>
          <FieldLabel htmlFor="cpx-ann-title">{t(k("cp.x.ann_title"))}</FieldLabel>
          <Input id="cpx-ann-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="cpx-ann-body">{t(k("cp.x.ann_body"))}</FieldLabel>
          <Textarea id="cpx-ann-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        {error ? (
          <p role="alert" className="m-0 text-[length:var(--t-14)] text-[var(--c-red)]">
            {error}
          </p>
        ) : null}
        <Button size="lg" loading={busy} disabled={!title.trim()} onClick={() => void go()}>
          {t(k("cp.x.publish"))}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function useHealthView(s: Subject, h: Overview | null, done: () => Promise<void>): View {
  const { t, locale } = useI18n();
  const may = useMay();
  const menu = menuHrefs(useMenu());
  const [history, setHistory] = useState<BackupEntry[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [announcing, setAnnouncing] = useState(false);
  const part = s.kind === "health" ? s.ref : null;
  useEffect(() => {
    if (part === "backups")
      cp.backups(20).then(
        (r) => setHistory(r.backups ?? []),
        () => setHistory([]),
      );
  }, [part]);
  if (!part || !h) return { title: "", sub: "", sentence: "", facts: null, now: null };

  const row = rowOf(t, s, h);
  const tone = partTone(h, part);
  const minute = t(k("cp.x.every_minute"));
  // The charts: Grafana's dashboard where the deployment has one, else the console's own (Ops installed).
  const charts = (grafana: string, own: string) =>
    h.grafana_url ? (
      <MainButton label={t(k("cp.x.open_grafana"))} note={t(k("cp.x.open_grafana_note"))} href={`${h.grafana_url}${grafana}`} />
    ) : own && menu.includes(own) ? (
      <MainButton label={t(k("cp.x.open_charts"))} note={t(k("cp.x.open_grafana_note"))} href={own} />
    ) : null;
  const nothing = (text: string, grafana = "", own = "") => (
    <>
      <NowCard tone={tone === "g" || tone === "n" ? "calm" : "turn"} title={t(k("cp.x.nothing"))} text={text} />
      {charts(grafana, own)}
    </>
  );
  const err = error ? (
    <p role="alert" className="m-0 text-[length:var(--t-14)] text-[var(--c-red)]">
      {error}
    </p>
  ) : null;

  switch (part) {
    case "api":
      return {
        title: row.name,
        sub: minute,
        sentence: !h.api.read
          ? t(k("cp.x.api_unmeasured"))
          : t(k(tone === "g" ? "cp.x.api_sentence" : "cp.x.api_sentence_bad"), {
              rps: String(Math.round(h.api.requests_per_second)),
              err: pct(h.api.error_rate),
              p95: sec(h.api.p95_seconds),
            }),
        facts: h.api.read ? (
          <Facts
            rows={[
              { k: t(k("cp.x.f_ok")), v: pct(1 - h.api.error_rate), v2: "", tone: tone === "r" ? "r" : "g" },
              {
                k: t(k("cp.x.f_failed")),
                v: pct(h.api.error_rate),
                v2: t(k("cp.x.threshold"), { v: "1%" }),
                tone: tone === "r" ? "r" : "g",
              },
              { k: t(k("cp.x.f_answer")), v: `${sec(h.api.p95_seconds)} ${t(k("cp.x.sec"))}`, v2: "", tone: tone === "y" ? "y" : "g" },
            ]}
          />
        ) : null,
        now: nothing(t(k(tone === "g" || tone === "n" ? "cp.x.surfaces" : "cp.x.api_now")), "/d/nexus-api", "/cp/ops/monitoring/api"),
      };
    case "external": {
      const w = worstExternal(h);
      const bad = (tone === "r" || tone === "y") && w;
      return {
        title: row.name,
        sub: minute,
        sentence: !h.external.length
          ? t(k("cp.x.not_measured"))
          : bad
            ? w.error_rate > 0.01
              ? t(k("cp.x.ext_sentence_errors"), { name: w.system, err: pct(w.error_rate) })
              : t(k("cp.x.ext_sentence_slow"), { name: w.system, p95: sec(w.p95_seconds) })
            : t(k("cp.x.ext_sentence")),
        facts: (
          <Facts
            rows={h.external.map((e) => ({
              key: e.system,
              k: e.system,
              v: e.measured ? `${t(k("cp.x.f_answer_short"))} ${sec(e.p95_seconds)} ${t(k("cp.x.sec"))}` : t(k("cp.x.not_measured")),
              v2: e.measured ? `${t(k("cp.x.f_error_short"))} ${pct(e.error_rate)}` : "",
              tone: tone3(e.state),
            }))}
          />
        ),
        now: bad ? (
          <>
            <NowCard eyebrow={t(k("cp.x.your_turn"))} title={t(k("cp.x.nothing"))} text={t(k("cp.x.ext_now"), { name: w.system })} />
            {may("announce") ? (
              <MainButton label={t(k("cp.x.tell_users"))} note={t(k("cp.x.tell_users_note"))} onClick={() => setAnnouncing(true)} />
            ) : null}
            {announcing ? <AnnounceDialog first={row.name} onClose={() => setAnnouncing(false)} /> : null}
          </>
        ) : (
          nothing(t(k("cp.x.surfaces")), "/d/nexus-external", "/cp/ops/monitoring/external")
        ),
      };
    }
    case "infra":
      return {
        title: row.name,
        sub: minute,
        sentence: t(k(tone === "g" || tone === "n" ? "cp.x.infra_sentence" : "cp.x.infra_sentence_bad")),
        facts: (
          <>
            <Facts
              rows={h.infra.map((i) => ({
                key: i.name,
                k: i.name,
                v: i.measured ? `${Math.round(i.value)}${i.unit}` : t(k("cp.x.not_measured")),
                v2: i.measured ? t(k("cp.x.threshold"), { v: `${i.warning}${i.unit}` }) : "",
                tone: tone3(i.state),
              }))}
            />
            <Facts title={t(k("cp.x.warnings"))} rows={h.warnings.map((x) => ({ k: "", v: oneLanguage(x, locale) }))} />
          </>
        ),
        now: nothing(t(k(tone === "g" || tone === "n" ? "cp.x.surfaces" : "cp.x.infra_now")), "/d/nexus-infra", "/cp/ops/monitoring/infra"),
      };
    case "jobs":
      return {
        title: row.name,
        sub: minute,
        sentence: t(k(tone === "r" ? "cp.x.jobs_sentence_bad" : tone === "y" ? "cp.x.jobs_sentence_orgs" : "cp.x.jobs_sentence")),
        facts: (
          <>
            <Facts
              rows={h.background.map((b) => ({
                key: b.name,
                k: jobName(b.name, t),
                v: b.ok ? (b.last_run ? t(k("cp.x.last_ran"), { n: before(t, b.last_run) }) : "—") : jobDetail(b.detail, t),
                v2: b.pending ? t(k("cp.x.pending"), { n: String(b.pending) }) : "",
                tone: b.ok ? "g" : "r",
              }))}
            />
            <Facts
              title={t(k("cp.x.orgs_trouble"))}
              rows={h.tenant_trouble.map((x) => ({
                key: x.tenant_id,
                k: x.name,
                v: x.sample,
                v2: t(k("cp.x.failures"), { n: String(x.failures) }),
                tone: "y",
              }))}
            />
            <ScheduledReports />
          </>
        ),
        now: nothing(t(k(tone === "g" ? "cp.x.surfaces" : "cp.x.jobs_now"))),
      };
    case "backups": {
      const b = h.backups;
      const days = daysSince(b.last_restore_test_at);
      const record = async () => {
        setBusy(true);
        setError("");
        try {
          await cp.recordRestoreTest(note.trim(), note.trim());
          setNote("");
          await done();
        } catch (e) {
          setError(describeError(e, t));
        } finally {
          setBusy(false);
        }
      };
      return {
        title: row.name,
        sub: b.last_backup_at ? formatMoment(b.last_backup_at) : "",
        sentence: !b.read
          ? t(k("cp.x.backups_unread"))
          : !b.configured
            ? t(k("cp.x.backups_off_sentence"))
            : tone === "r"
              ? t(k("cp.x.backups_sentence_bad"))
              : tone === "y"
                ? t(k("cp.x.restore_sentence"), { n: days === null ? t(k("cp.x.never")) : t(k("cp.x.ago_day"), { n: String(days) }) })
                : t(k("cp.x.backups_sentence")),
        facts: b.configured ? (
          <>
            <Facts
              rows={[
                {
                  k: t(k("cp.x.f_last_backup")),
                  v: b.last_backup_at ? formatMoment(b.last_backup_at) : "—",
                  v2: b.last_size_mb ? `${b.last_size_mb} MB` : "",
                  tone: b.last_ok ? "g" : "r",
                },
                {
                  k: t(k("cp.x.f_restore_test")),
                  v: b.last_restore_test_at ? formatDay(b.last_restore_test_at) : t(k("cp.x.never")),
                  v2: b.last_detail,
                  tone: tone === "y" ? "y" : "g",
                },
              ]}
            />
            <Facts
              title={t(k("cp.x.f_history"))}
              rows={history.map((e) => ({
                key: e.id,
                k: t(k(e.kind === "restore_test" ? "cp.x.f_restore_test" : "cp.x.f_backup")),
                v: formatMoment(e.started_at),
                v2: e.detail || (e.size_mb ? `${e.size_mb} MB` : ""),
                tone: e.ok ? "g" : "r",
              }))}
            />
          </>
        ) : null,
        now:
          b.configured && may("settings.write") ? (
            <>
              <NowCard
                eyebrow={tone === "g" ? undefined : t(k("cp.x.your_turn"))}
                tone={tone === "g" ? "calm" : "turn"}
                title={t(k("cp.x.restore_q"))}
                text={t(k("cp.x.restore_now"), { n: String(RESTORE_TEST_DAYS) })}
              >
                <Field className="mt-2">
                  <FieldLabel htmlFor="cpx-restore">{t(k("cp.x.restore_how"))}</FieldLabel>
                  <Textarea id="cpx-restore" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
              </NowCard>
              {err}
              <MainButton
                label={t(k("cp.x.restore_mark"))}
                note={t(k("cp.x.audit_kept"))}
                busy={busy || !note.trim()}
                onClick={() => void record()}
              />
            </>
          ) : (
            nothing(t(k(tone === "r" ? "cp.x.backups_now" : "cp.x.surfaces")))
          ),
      };
    }
    case "version":
      return {
        title: row.name,
        sub: h.version.migration_applied_at ? formatDay(h.version.migration_applied_at) : "",
        sentence:
          tone === "y"
            ? t(k("cp.x.catalog_sentence"), { detail: h.catalog.detail })
            : t(k("cp.x.version_sentence"), { v: h.version.release || h.version.platform }),
        facts: (
          <Facts
            rows={[
              { k: t(k("cp.x.f_platform")), v: h.version.platform || "—" },
              { k: t(k("cp.x.f_release")), v: h.version.release || "—" },
              { k: t(k("cp.x.f_migration")), v: String(h.version.migration) },
              { k: t(k("cp.x.f_catalog")), v: h.catalog.last_sync_at ? ago(t, h.catalog.last_sync_at) : "—" },
            ]}
          />
        ),
        now:
          tone === "y" && may("settings.write") ? (
            <>
              <NowCard eyebrow={t(k("cp.x.your_turn"))} title={t(k("cp.x.catalog_q"))} text={t(k("cp.x.audit_kept"))} />
              {err}
              <MainButton
                label={t(k("cp.x.catalog_sync"))}
                note={t(k("cp.x.next_opens"))}
                busy={busy}
                onClick={() => {
                  setBusy(true);
                  cp.syncCatalog()
                    .then(done, (e: unknown) => setError(describeError(e, t)))
                    .finally(() => setBusy(false));
                }}
              />
            </>
          ) : (
            nothing(t(k("cp.x.version_now")))
          ),
      };
  }
}

/** The server's warnings come as «монгол / English»: the reader's language only. */
function oneLanguage(text: string, locale: string): string {
  const parts = text.split(" / ");
  return parts.length === 2 ? (locale === "en" ? parts[1] : parts[0]).trim() : text;
}
