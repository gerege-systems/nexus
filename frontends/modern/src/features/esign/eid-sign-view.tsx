"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Clock, Download, Loader2, FileText, PenLine, Plus, RotateCcw, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { saveBlob } from "@/shell/save-blob";
import { esign, EsignApiError, type Representation, type SignLook, type SignSession } from "@/features/esign/api";
import { useI18n } from "@/shared/i18n";
import { SelectField, SignerIdField } from "@/features/esign/fields";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Stepper } from "@/components/ui/stepper";
import { errorCode, useErrorMessage } from "./shared";
import { ActionTile, SaveToDrive } from "./save-to-drive";
import { leaveForApp, SignForm, useReturnFromApp, WaitSteps } from "./sign-form";

/**
 * Citizen PDF signing with e-ID (PIN2): pick a file → confirm on the phone → download.
 * In an organisation's name it is still the citizen's PIN2 certificate; e-ID checks the representation.
 */
type Phase =
  | { kind: "idle" }
  // A PDF chosen: where the signature goes and how, before PIN2 (sign-form).
  | { kind: "ready"; file: File; busy?: boolean }
  | { kind: "uploading"; filename: string; orgName?: string }
  // The account is not linked to e-ID: who signs is asked, the chosen file kept.
  | { kind: "identity"; file: File; orgName?: string; message: string; look?: SignLook }
  | { kind: "waiting"; session: SignSession; orgName?: string }
  // PIN2 in and verified, the document being signed (retried on a backoff); since: when it began.
  | { kind: "stamping"; session: SignSession; orgName?: string; since: number }
  | { kind: "completed"; session: SignSession; orgName?: string }
  | { kind: "error"; message: string };

/** e-ID's PAdES profile takes at most 10 223 616 bytes (pades.MaxInputBytes): refused here before any upload. */
const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = 10_223_616;

/** The pause after "still pending": the status long-polls up to 20 s, so each ask waits for the last. */
const POLL_PAUSE_MS = 1500;

/** The pause while the stamp is outstanding: the server retries it 30 s to 5 min apart. */
const STAMP_POLL_PAUSE_MS = 5000;

const MAX_POLL_FAILURES = 10; // failed status reads in a row (network, 5xx, timeouts) before the wait is given up

/** Which of the three steps a phase is on: pick → confirm on the phone → done. */
function stepOf(phase: Phase): number {
  switch (phase.kind) {
    case "idle":
    case "ready":
    case "identity":
    case "error":
      return 0;
    case "uploading":
    case "waiting":
    case "stamping":
      return 1;
    case "completed":
      return 2;
  }
}

export default function EidSignView({ onSigned }: { onSigned?: () => void }) {
  const { t, locale } = useI18n();
  const describe = useErrorMessage();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [orgEtsi, setOrgEtsi] = useState("");
  // Kept for the session only, never persisted: it is a national identifier,
  // and it exists here purely so a citizen signing several documents does not
  // retype it each time.
  const [signerId, setSignerId] = useState("");
  const [orgs, setOrgs] = useState<Representation[]>([]);
  const [orgsLoading, setOrgsLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Bumped by each ceremony, watch, reset, cancel and unmount: a stale ticket's poll or upload is abandoned.
  const ticket = useRef(0);

  const orgLabel = useCallback((org: Representation) => (locale === "en" && org.org_name_en ? org.org_name_en : org.org_name), [locale]);

  useEffect(() => {
    let active = true;
    esign
      .organizations()
      .then((list) => active && setOrgs(list || []))
      .catch(() => active && setOrgs([]))
      .finally(() => active && setOrgsLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      ticket.current++;
    },
    [],
  );

  /** Polls until the ceremony reaches a terminal state. */
  const watch = useCallback(
    async (session: SignSession, orgName?: string) => {
      const mine = ++ticket.current;
      let stampingSince: number | undefined;
      let failures = 0;
      while (ticket.current === mine) {
        let current: SignSession;
        try {
          current = await esign.session(session.session_id);
          failures = 0;
        } catch (err) {
          // Transient (network, 5xx, timeout) is no verdict, the phone still waits; 403/404 or a long outage is.
          const final = err instanceof EsignApiError && (err.status === 403 || err.status === 404);
          if (final || ++failures >= MAX_POLL_FAILURES) {
            if (ticket.current === mine) setPhase({ kind: "error", message: describe(err, t("esign.message.sign_failed")) });
            return;
          }
          await sleep(POLL_PAUSE_MS);
          continue;
        }
        if (ticket.current !== mine) return;

        if (current.state === "completed") {
          setPhase({ kind: "completed", session: current, orgName });
          onSigned?.();
          return;
        }
        if (current.state === "rejected" || current.state === "expired" || current.state === "failed") {
          setPhase({
            kind: "error",
            message:
              current.state === "expired"
                ? t("esign.message.sign_expired")
                : current.state === "rejected"
                  ? t("esign.message.sign_rejected")
                  : current.failure_reason === "stamp_unavailable"
                    ? t("esign.message.stamp_unavailable")
                    : t("esign.message.sign_failed"),
          });
          return;
        }
        if (current.state === "stamping") {
          stampingSince ??= Date.now();
          setPhase({ kind: "stamping", session: current, orgName, since: stampingSince });
          // Quick while the first attempt is still running; the server's own pace after.
          await sleep(Date.now() - stampingSince < 30_000 ? POLL_PAUSE_MS : STAMP_POLL_PAUSE_MS);
          continue;
        }
        await sleep(POLL_PAUSE_MS);
      }
    },
    [onSigned, t, describe],
  );

  // Back from e-ID's app (Web2App): the ceremony this tab started, watched again.
  useReturnFromApp(
    useCallback(
      (session: SignSession | null, orgName?: string) => {
        if (!session) return setPhase({ kind: "error", message: t("esign.message.sign_expired") });
        setPhase({ kind: "waiting", session, orgName });
        void watch(session, orgName);
      },
      [watch, t],
    ),
  );

  const [dragging, setDragging] = useState(false);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared straight away so picking the same file twice still fires change.
    event.target.value = "";
    if (file) await takeFile(file);
  }

  async function takeFile(file: File) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setPhase({ kind: "error", message: t("esign.message.not_a_pdf") });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setPhase({
        kind: "error",
        message: t("esign.message.file_too_large", {
          size: (file.size / (1024 * 1024)).toFixed(1),
          max: MAX_UPLOAD_MB,
        }),
      });
      return;
    }

    setPhase({ kind: "ready", file });
  }

  function sign(file: File, look: SignLook) {
    const selected = orgs.find((org) => org.org_etsi === orgEtsi);
    void start(file, selected ? orgLabel(selected) : undefined, signerId, look);
  }

  /** Starts a ceremony, asking who signs when the account cannot say. */
  async function start(file: File, orgName: string | undefined, signer: string, look?: SignLook) {
    const mine = ++ticket.current;
    setPhase({ kind: "uploading", filename: file.name, orgName });
    try {
      const session = await esign.signFile(file, orgEtsi || undefined, signer.trim() || undefined, look);
      if (ticket.current !== mine) return;
      if (session.device_link) {
        // A phone's browser: e-ID's app opens in this tab and returns through /auth/eid/callback.
        leaveForApp(session, orgName);
        return;
      }
      setPhase({ kind: "waiting", session, orgName });
      void watch(session, orgName);
    } catch (err) {
      const code = errorCode(err);
      // Not a dead end: the API takes an explicit signer, so ask for one and
      // keep the file rather than making the citizen start over.
      if (code === "NO_SIGNER_IDENTITY" || code === "INVALID_SIGNER") {
        setPhase({ kind: "identity", file, orgName, message: describe(err), look });
        return;
      }
      setPhase({ kind: "error", message: describe(err, t("esign.message.sign_failed")) });
    }
  }

  function reset() {
    ticket.current++;
    setPhase({ kind: "idle" });
  }

  async function cancel(session: SignSession) {
    ticket.current++;
    try {
      await esign.cancelSession(session.session_id);
    } catch {
      // The ceremony is abandoned from this side either way; a failed cancel
      // only leaves a row for the housekeeping sweep to close.
    }
    setPhase({ kind: "idle" });
  }

  async function downloadSigned(session: SignSession) {
    try {
      const blob = await esign.downloadSigned(session.session_id);
      await saveBlob(blob, session.filename.replace(/\.pdf$/i, "") + "-signed.pdf");
    } catch (err) {
      setPhase({ kind: "error", message: describe(err, t("esign.message.error_download_short")) });
    }
  }

  const fileLine = (name: string) => (
    <p className="text-sm text-muted mt-1 inline-flex items-center gap-1.5">
      <FileText className="w-3.5 h-3.5" aria-hidden />
      {name}
    </p>
  );

  const orgLine = (orgName?: string) =>
    orgName ? (
      <p className="text-sm text-accent mt-1 flex items-center justify-center gap-1.5">
        <Building2 className="w-3.5 h-3.5" aria-hidden />
        {t("esign.message.on_behalf_of", { org: orgName })}
      </p>
    ) : null;

  return (
    <div className="space-y-4">
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={onFile}
        aria-label={t("esign.action.pick_pdf")}
      />

      <Stepper
        aria-label={t("esign.view.tab_sign")}
        current={stepOf(phase)}
        steps={[{ title: t("esign.step.pick") }, { title: t("esign.step.confirm") }, { title: t("esign.step.done") }]}
      />

      {(phase.kind === "idle" || phase.kind === "ready") && (
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="flex-row flex-wrap items-center gap-2 px-4 py-3 pb-3 border-b border-line">
            <PenLine className="w-4 h-4 text-accent" aria-hidden />
            <CardTitle className="text-sm">{t("esign.view.pick_document")}</CardTitle>
            <SelectField
              id="esign-onbehalf"
              label={t("esign.field.sign_as")}
              hideLabel
              className="ms-auto w-full sm:w-72"
              value={orgEtsi}
              onValueChange={setOrgEtsi}
              disabled={orgsLoading}
              options={[
                { value: "", label: t("esign.field.sign_as_self") },
                ...orgs.map((org) => ({
                  value: org.org_etsi,
                  label: `${orgLabel(org)}${org.right_type ? ` (${org.right_type})` : ""}`,
                })),
              ]}
            />
          </CardHeader>

          <CardContent className="px-4 py-8 text-center">
            {phase.kind === "ready" ? (
              <SignForm
                file={phase.file}
                busy={!!phase.busy}
                onOtherFile={() => fileRef.current?.click()}
                onSign={(look) => sign(phase.file, look)}
              />
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void takeFile(file);
                }}
                className={`flex w-full touch-manipulation flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 transition-colors ${dragging ? "border-accent bg-accent-soft" : "border-line bg-surface"} hover:border-accent hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring outline-none`}
              >
                <span className="inline-flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Plus className="size-8" aria-hidden />
                </span>
                <span className="text-base font-semibold text-foreground">{t("esign.action.pick_pdf")}</span>
                <span className="text-sm text-muted">{t("esign.message.drop_pdf")}</span>
                <span className="text-xs text-muted">{t("esign.message.pdf_only")}</span>
              </button>
            )}
            <p className="mt-3 text-xs text-muted">
              {orgEtsi
                ? t("esign.message.on_behalf_hint")
                : !orgsLoading && orgs.length === 0
                  ? t("esign.message.no_organizations")
                  : t("esign.message.sign_as_hint")}
            </p>
          </CardContent>
        </Card>
      )}

      {phase.kind === "identity" && (
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="flex-row items-center gap-2 px-4 py-3 pb-3 border-b border-line">
            <UserRound className="w-4 h-4 text-accent" aria-hidden />
            <CardTitle className="text-sm">{t("esign.view.signer_identity")}</CardTitle>
          </CardHeader>

          <form
            className="px-4 py-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (signerId.trim()) void start(phase.file, phase.orgName, signerId, phase.look);
            }}
          >
            <p className="text-sm text-muted max-w-md mx-auto text-center">{phase.message}</p>

            <div className="max-w-sm mx-auto mt-5">
              <SignerIdField value={signerId} onChange={setSignerId} />
              <p className="text-xs text-muted mt-1">{t("esign.message.signer_id_link_hint")}</p>

              <p className="text-xs text-muted mt-4 inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" aria-hidden />
                {phase.file.name}
              </p>
            </div>

            <div className="mt-5 flex gap-2.5 justify-center flex-wrap">
              <Button type="submit" disabled={!signerId.trim()}>
                {t("esign.action.continue_signing")}
              </Button>
              <Button type="button" variant="outline" onClick={reset} leadingIcon={<RotateCcw />}>
                {t("base.action.cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {phase.kind === "uploading" && (
        <Card className="text-center" role="status" aria-live="polite">
          <Clock className="w-7 h-7 text-accent mx-auto animate-pulse" aria-hidden />
          <p className="font-semibold text-foreground mt-3">{t("esign.message.uploading")}</p>
          {fileLine(phase.filename)}
          <WaitSteps step={0} />
        </Card>
      )}

      {phase.kind === "waiting" && (
        <Card className="text-center">
          <div className="w-14 h-14 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center">
            <Smartphone className="w-7 h-7" aria-hidden />
          </div>
          <h2 className="text-lg font-semibold text-foreground mt-3.5">{t("esign.view.confirm_on_phone")}</h2>
          {fileLine(phase.session.filename)}
          {orgLine(phase.orgName)}

          {phase.session.verification_code && (
            <>
              <p className="text-xs uppercase tracking-[0.18em] text-muted mt-5">{t("esign.field.verification_code")}</p>
              <div className="flex justify-center gap-2.5 mt-2">
                {phase.session.verification_code.split("").map((digit, index) => (
                  <span
                    key={index}
                    className="w-11 h-14 inline-flex items-center justify-center text-2xl font-semibold font-mono text-accent bg-surface-2 rounded-lg"
                  >
                    {digit}
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted mt-2 max-w-sm mx-auto">{t("esign.message.vc_not_pin")}</p>
            </>
          )}

          <p className="text-sm text-muted mt-5 max-w-sm mx-auto leading-relaxed">{t("esign.message.pin2_instruction")}</p>
          <WaitSteps step={1} />

          <Button type="button" variant="outline" className="mt-5" onClick={() => cancel(phase.session)} leadingIcon={<RotateCcw />}>
            {t("base.action.cancel")}
          </Button>
        </Card>
      )}

      {phase.kind === "stamping" && (
        <Card className="text-center" role="status" aria-live="polite">
          <div className="w-14 h-14 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center">
            <Loader2 className="w-7 h-7 animate-spin" aria-hidden />
          </div>
          <h2 className="text-lg font-semibold text-foreground mt-3.5">{t("esign.view.stamping")}</h2>
          {fileLine(phase.session.filename)}
          {orgLine(phase.orgName)}
          <WaitSteps step={2} />
          {/* Said only once it is taking long: then the timestamp service is what is slow. */}
          {Date.now() - phase.since > 30_000 ? (
            <p className="text-sm text-muted mt-5 max-w-sm mx-auto leading-relaxed">{t("esign.message.stamping")}</p>
          ) : null}
        </Card>
      )}

      {phase.kind === "completed" && (
        <Card className="text-center">
          <div className="w-14 h-14 rounded-lg bg-success-soft text-success inline-flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" aria-hidden />
          </div>
          <h2 className="text-lg font-semibold text-foreground mt-3.5">{t("esign.message.sign_success")}</h2>
          <p className="text-sm text-muted mt-1">{phase.session.filename}</p>
          {orgLine(phase.orgName)}
          {phase.session.certificate_level && <p className="text-xs text-muted mt-2 font-mono">{phase.session.certificate_level}</p>}
          {phase.session.verify_url ? (
            <a
              href={phase.session.verify_url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm font-semibold text-accent"
            >
              e-ID-ийн баталгаажуулах хуудас ↗
            </a>
          ) : null}

          <div className="mt-6 grid gap-3 sm:grid-cols-3 text-left">
            <ActionTile
              icon={<Download />}
              title={t("base.action.download")}
              hint={t("esign.message.download_hint")}
              onClick={() => downloadSigned(phase.session)}
            />
            <SaveToDrive session={phase.session} />
            <ActionTile
              icon={<RotateCcw />}
              title={t("esign.action.sign_again")}
              hint={t("esign.message.sign_again_hint")}
              onClick={reset}
            />
          </div>
        </Card>
      )}

      {phase.kind === "error" && (
        <Card className="space-y-4">
          <Alert variant="danger" live>
            {phase.message}
          </Alert>
          <Button type="button" variant="outline" onClick={reset} leadingIcon={<RotateCcw />}>
            {t("base.action.retry")}
          </Button>
        </Card>
      )}
    </div>
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
