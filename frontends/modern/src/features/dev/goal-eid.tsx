"use client";

/**
 * Goal 3 «e-ID-г шууд ашиглах» (was /dev/eid and /dev/ca): an organisation becomes a relying party of the e-ID CA —
 * AUTH (a citizen proven by their certificate), SIGN (a qualified signature), App2App. The segment picks what to read;
 * the code is the CA's API and the application's own request, beside it the person's applications and their state.
 * Steps are the application (POST /me/rp-applications): Байгууллага · Холбоо барих · Зориулалт · Илгээх · Шийдвэр.
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { coreApi, request } from "@/shared/api/client";
import { isHome } from "@/shell/workspace-kind.mjs";
import { useBrand } from "@/shared/brand-context";
import { formatDay, formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { cn } from "@/lib/utils";
import { eidDone, latest, useDev, type Receipt } from "@/features/dev/console-data";
import { Body, Card, CodeCard, KV, Mid, MidHead, MiniRows, Segs, ToolRow } from "@/features/dev/console-kit";
import { StepPanel, useSignInStep, type Step } from "@/features/dev/step-panel";

const EMPTY = {
  org_name: "",
  org_register: "",
  contact_name: "",
  contact_email: "",
  contact_phone: "",
  website: "",
  purpose: "AUTH",
  callback_hosts: "",
  cert_subject: "",
  note: "",
};
type Form = typeof EMPTY;
type Topic = "auth" | "sign" | "app2app";
const PILL: Record<string, string> = {
  PENDING: "bg-[var(--c-yellow-soft)] text-[var(--c-ink)]",
  APPROVED: "bg-[var(--success-subtle)] text-[var(--success-foreground)]",
  REJECTED: "bg-[var(--c-red-soft)] text-[var(--c-red)]",
};

export default function GoalEid() {
  const { t } = useI18n();
  const { eid } = useBrand();
  const d = useDev();
  const signIn = useSignInStep("/dev/eid");
  const [topic, setTopic] = useState<Topic>("auth");
  const [form, setForm] = useState<Form>(EMPTY);
  const [passed, setPassed] = useState<string[]>([]);
  const [drafting, setDrafting] = useState(false);
  const last = latest(d.receipts);
  const fresh = drafting || !last;
  const pass = (id: string) => setPassed((p) => [...new Set([...p, id])]);
  const status = (s: string) => (s in PILL ? t(`developer.ca.status.${s}`) : s);

  const input = (key: keyof Form, label: string, extra: ComponentProps<typeof Input> = {}, hint?: string): ReactNode => (
    <Field key={key}>
      <FieldLabel htmlFor={`ca-${key}`}>{label}</FieldLabel>
      <Input id={`ca-${key}`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
  const sent = eidDone(fresh ? undefined : last);
  const step = (id: string, i: number, body: ReactNode, ok: boolean, what: string): Step => ({
    id,
    name: t(`devc.eid.${id}.name`),
    what: fresh ? (passed.includes(id) ? what : t(`devc.eid.${id}.what`)) : what,
    done: fresh ? passed.includes(id) : sent[i]!,
    title: t(`devc.eid.${id}.title`),
    text: t(`devc.eid.${id}.text`),
    body,
    act: { label: t("devc.continue"), note: t("devc.eid.note"), disabled: !ok || !d.me, run: () => pass(id) },
  });
  const submit = async () => {
    await request<Receipt>("/me/rp-applications", { method: "POST", body: JSON.stringify(form) });
    setForm(EMPTY);
    setPassed([]);
    setDrafting(false);
    await d.reload();
  };
  // The organisation is the one the developer works in, registered on the main site — never typed here: its name and
  // register number are read from its record. In their own space they are sent to the main site to register or pick one.
  const inOrg = !!d.me && !isHome({ kind: d.me.workspace_kind });
  const [org, setOrg] = useState<{ name: string; register: string } | null>(null);
  useEffect(() => {
    if (!inOrg) return;
    coreApi.getOrganisation().then(
      (o) => {
        const found = { name: o.legal_name || o.name, register: o.registration_number ?? "" };
        setOrg(found);
        setForm((f) => ({ ...f, org_name: found.name, org_register: found.register }));
      },
      () => setOrg(null),
    );
  }, [inOrg]);
  const mainSite =
    typeof window === "undefined"
      ? "/"
      : `${window.location.protocol}//${window.location.host.replace(/^developer\./, "")}/account/settings/organisations`;
  const shownOrg = fresh ? form.org_name : (last?.org_name ?? "");
  const steps: Step[] = [
    ...signIn,
    step(
      "org",
      0,
      inOrg ? (
        <KV
          rows={[
            [t("developer.ca.org_name"), org?.name || "…"],
            [t("developer.ca.org_register"), org ? org.register || t("devc.eid.org.no_register") : "…"],
          ]}
        />
      ) : (
        <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">
          {t("devc.eid.org.need")}{" "}
          <a href={mainSite} className="font-bold text-primary underline">
            {t("devc.eid.org.main_site")}
          </a>
        </p>
      ),
      inOrg && !!form.org_name.trim() && !!form.org_register.trim(),
      shownOrg,
    ),
    step(
      "contact",
      1,
      <>
        {input("contact_name", t("developer.ca.contact_name"), { required: true })}
        {input("contact_email", t("developer.ca.contact_email"), { required: true, type: "email" })}
        {input("contact_phone", t("developer.ca.contact_phone"), { type: "tel" })}
      </>,
      !!form.contact_name.trim() && /\S+@\S+/.test(form.contact_email),
      form.contact_email || t("devc.eid.contact.what"),
    ),
    step(
      "purpose",
      2,
      <RadioGroup value={form.purpose} onValueChange={(purpose) => setForm({ ...form, purpose })} aria-label={t("developer.ca.purpose")}>
        {[
          ["AUTH", t("developer.ca.purpose_auth")],
          ["SIGN", t("developer.ca.purpose_sign")],
          ["AUTH,SIGN", t("developer.ca.purpose_both")],
        ].map(([v, label]) => (
          <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 text-[length:var(--t-14)] font-bold">
            <RadioGroupItem value={v!} />
            {label}
          </label>
        ))}
      </RadioGroup>,
      true,
      fresh ? form.purpose : (last?.purpose ?? ""),
    ),
    {
      ...step(
        "send",
        3,
        <>
          {input(
            "callback_hosts",
            t("developer.ca.callback_hosts"),
            { placeholder: "app.example.mn, myapp://" },
            t("devc.eid.send.hosts_hint"),
          )}
          {input("cert_subject", t("developer.ca.cert_subject"), { placeholder: "CN=..., O=..., C=MN" }, t("devc.eid.send.cert_hint"))}
          {input("website", t("developer.ca.website"), { type: "url", placeholder: "https://" })}
          {input("note", t("developer.ca.note"))}
        </>,
        true,
        last && !fresh ? `${last.ca_application_id} · ${formatDay(last.created_at)}` : "",
      ),
      act: {
        label: t("developer.ca.submit"),
        note: t("devc.eid.send.note"),
        disabled: !d.me || !["org", "contact", "purpose"].every((s) => passed.includes(s)),
        run: submit,
      },
    },
    {
      id: "decision",
      name: t("devc.eid.decision.name"),
      what: last && !fresh ? status(last.status) : t("devc.eid.decision.what"),
      done: sent[4]!,
      now: last?.status === "REJECTED" && !fresh ? t("developer.ca.status.REJECTED") : undefined,
      title: last?.status === "REJECTED" && !fresh ? t("devc.eid.decision.rejected") : t("devc.eid.decision.title"),
      text: last?.review_note || t("devc.eid.decision.text"),
      act:
        last?.status === "REJECTED" && !fresh
          ? { label: t("devc.eid.again"), note: t("devc.eid.again_note"), run: () => setDrafting(true) }
          : { label: t("devc.eid.refresh"), note: t("devc.eid.decision.note"), disabled: fresh, run: () => d.reload() },
    },
  ];
  const at = fresh ? 1 : last?.status === "APPROVED" ? 3 : 2;
  const base = typeof window === "undefined" ? "" : window.location.origin;
  const code: Record<Topic, { title: string; code: string }> = {
    auth: {
      title: `https://${eid.host}`,
      code: `POST /authentication/device-link/anonymous            QR / same device
POST /authentication/notification/etsi/PNOMN-{civil}  push by register number
GET  /session/{id}?timeoutMs=25000                    long-poll
# every call: relyingPartyUUID + your secret as Bearer`,
    },
    sign: {
      title: "PAdES",
      code: `# the PDF never leaves your server; the phone signs a 32-byte DTBS with PIN2
1. certificate choice        → the citizen picks a signing certificate (no PIN)
2. pades.Prepare(pdf, cert)  → DTBS, sent to that same device
   POST /signature/notification/etsi/{PNOMN-…}
3. verify                    → chain, SIGN profile, QUALIFIED, your digest, the same citizen
4. pades.Complete            → TSA + OCSP/CRL → PAdES-BASELINE-LT`,
    },
    app2app: {
      title: "App2App",
      code: `iOS SDK (Swift)      https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/ios/ios-sdk
Android SDK (Kotlin) https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/android/android-sdk
${eid.caName} API (v3)  https://${eid.host}/.well-known/eid
# your app opens the ${eid.name} app and comes back to a host listed in callback_hosts`,
    },
  };
  const facts: Record<Topic, string[]> = {
    auth: ["qr", "web2app", "app2app", "push", "v3"],
    sign: ["chain", "digest"],
    app2app: ["hosts", "mtls"],
  };

  return (
    <>
      <Mid>
        <MidHead title={t("devc.goal.eid")} sub={t("devc.eid.sub")} at={at} />
        <ToolRow
          tryIt={{ label: t("devc.eid.try"), run: () => void window.open(`https://${eid.host}/.well-known/eid`, "_blank", "noopener") }}
        >
          <Segs
            label={t("devc.eid.topic")}
            value={topic}
            onChange={setTopic}
            options={[
              ["auth", "AUTH"],
              ["sign", "SIGN"],
              ["app2app", "App2App"],
            ]}
          />
        </ToolRow>
        <Body
          code={
            <>
              <CodeCard title={code[topic].title} code={code[topic].code} />
              <Card title={t(`devc.eid.topic.${topic}`)}>
                <KV rows={facts[topic].map((f) => [f, t(`devc.eid.fact.${f}`)] as [string, string])} />
              </Card>
              <CodeCard
                title="POST /api/v1/me/rp-applications"
                code={`curl -X POST ${base}/api/v1/me/rp-applications \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(form.org_name ? form : { ...EMPTY, org_name: "…", contact_email: "dev@example.mn" })}'`}
              />
            </>
          }
          result={
            <Card title={`${t("developer.ca.mine")} · ${d.receipts.length}`}>
              {d.receipts.length ? (
                <MiniRows
                  rows={[...d.receipts]
                    .sort((a, b) => b.created_at.localeCompare(a.created_at))
                    .map((r) => ({
                      id: r.id,
                      name: `${r.ca_application_id} · ${r.org_name}`,
                      what: [r.purpose, formatDay(r.created_at), r.reviewed_at ? formatMoment(r.reviewed_at) : "", r.review_note ?? ""]
                        .filter(Boolean)
                        .join(" · "),
                      pill: (
                        <em
                          className={cn(
                            "inline-flex h-6 shrink-0 items-center rounded-[var(--r-pill)] px-2.5 text-[length:var(--t-12)] font-extrabold not-italic",
                            PILL[r.status] ?? PILL.PENDING,
                          )}
                        >
                          {status(r.status)}
                        </em>
                      ),
                    }))}
                />
              ) : (
                <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{t("developer.ca.empty")}</p>
              )}
            </Card>
          }
        />
      </Mid>
      <StepPanel
        steps={steps}
        extra={
          !fresh ? (
            <MiniRows
              rows={[
                {
                  id: "new",
                  name: t("devc.eid.new"),
                  what: t("devc.eid.new_sub"),
                  action: { label: t("devc.login.start"), run: () => setDrafting(true) },
                },
              ]}
            />
          ) : null
        }
        ready={{
          title: t("devc.eid.ready.title"),
          text: t("devc.eid.ready.text"),
          act: { label: t("devc.read_docs"), note: t("devc.eid.ready.note"), run: () => window.location.assign(d.docs) },
        }}
      />
    </>
  );
}
