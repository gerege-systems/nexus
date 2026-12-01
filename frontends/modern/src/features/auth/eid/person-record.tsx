"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { api } from "@/shell/api";
import { formatDay, formatMoment } from "@/shared/datetime";
import { Baby, Building2, FileKey2, Fingerprint, KeyRound, LogIn, PenLine, Smartphone } from "lucide-react";
import { initialsOf } from "@/shell/user-menu";
import { appear } from "@/shared/motion/appear";
import { IconChip, PillAction, StatCard } from "@/shared/card-parts";

/**
 * Иргэний e-ID CA (ca.eidmongolia.mn) дээрх өөрийн бүртгэл — модулийн хуудсууд
 * (app/my/(home)/eid/*) хуваалцдаг хэсгүүд.
 *
 * Бүх өгөгдөл CA-ийн PKI_READ endpoint-уудаас (gerege-ca docs/EID_PERSON_PKI.md)
 * платформын RP итгэмжлэлээр, нэвтэрсэн хүний холбосон e-ID-ээр хаяглагдаж ирнэ
 * — /profile-ийн адил id параметр байхгүй. Энд юу ч хадгалагдахгүй, юу ч
 * өөрчлөгдөхгүй: гэрчилгээ хүчингүй болгох, төхөөрөмж салгах нь Gerege
 * аппын (ПИН-тэй) ажил, хөтчийн session-д итгэх ажил биш.
 */

export type Counts = { valid: number; revoked: number; expired: number; suspended: number; total: number };
export type Summary = {
  personEtsi: string;
  firstName?: string;
  lastName?: string;
  familyName?: string;
  certificates: Counts;
  activity: { authentication: number; signature: number };
  devicesActive: number;
  devicesTotal: number;
  representationCount: number;
};
type Cert = {
  documentNumber: string;
  type: string;
  serialNumber: string;
  certificateLevel: string;
  status: string;
  notBefore: string;
  notAfter: string;
  issuerDn: string;
  certValue?: string;
};
type Device = {
  deviceId?: string;
  documentNumber: string;
  platform?: string;
  pushTopic?: string;
  enrolledAt: string;
  active: boolean;
  deactivatedAt?: string | null;
};
type Activity = {
  sessionId?: string;
  flow: string;
  outcome: string;
  rpName?: string;
  subsystemName?: string;
  docText?: string;
  interactionType?: string;
  documentNumber?: string;
  clientIp?: string;
  timestamp: string;
};
type ActivityPage = {
  counts: { authentication: number; signature: number };
  sessions: Activity[];
  total: number;
  limit: number;
  offset: number;
};
type Child = { etsi: string; regNo: string; name: string; birthDate?: string; registered: boolean; certNotAfter?: string | null };
type Rep = {
  orgEtsi: string;
  orgRegister: string;
  orgName: string;
  orgNameEn?: string;
  role?: string;
  rightType: string;
  source: string;
  validFrom: string;
  validTo?: string | null;
};

function day(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : formatDay(d);
}
function moment(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : formatMoment(d);
}

/** CA-ийн хариуг хүний хэл рүү: статус нь шалтгаан, текст нь орчуулга. */
export function errorKey(e: unknown) {
  const { status: s, message } = (e ?? {}) as { status?: number; message?: string };
  const m = String(message || "");
  if (m === "eid_not_linked") return "profile.eid.error.not_linked";
  // The CA's own refusal arrives as 502 eid_forbidden: a 401/403 of ours would
  // read as this session's, not the platform's credential at the CA.
  if (m === "eid_forbidden" || s === 403) return "profile.eid.error.forbidden";
  if (s === 404) return "profile.eid.error.not_found";
  return "profile.eid.error.unreachable";
}

/** Нэг resource-ийг mount дээр нэг удаа татна. */
function useResourceOnce<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});
  useEffect(() => {
    let live = true;
    load()
      .then((data) => {
        if (live) setState({ data });
      })
      .catch((error) => {
        if (live) setState({ error });
      });
    return () => {
      live = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

type Tone = "success" | "danger" | "warning" | "neutral";
function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <Badge tone={tone} className="ms-1 whitespace-nowrap">
      {children}
    </Badge>
  );
}
const certTone = (s: string): Tone => (s === "VALID" ? "success" : s === "REVOKED" ? "danger" : s === "EXPIRED" ? "neutral" : "warning");

/** Label–value pairs under a record: the label muted, the value right-aligned. */
function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(13.75rem,1fr))] gap-x-5 gap-y-1.5 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-muted">{label}</dt>
          <dd className="m-0 break-all text-end text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const note = "mt-3 text-sm text-muted";

export type TP = { T: (k: string, v?: Record<string, string>) => string };

/**
 * CA-ийн enum утгыг (гэрчилгээний төрөл, статус, эрхийн төрөл, үр дүн…) шошго
 * болгоно. CA шинэ утга нэмбэл орчуулга нь хожимдоно — тэр үед t() түлхүүрээ
 * буцаадаг тул дэлгэцэнд `profile.eid.rep.right.SIGNER` гарч байв. Орчуулга
 * байхгүй бол утгыг өөрийг нь хүний хэлбэрээр («USER_REFUSED» → «User refused»).
 */
export function enumLabel(T: TP["T"], prefix: string, value?: string | null) {
  if (!value) return "—";
  const key = prefix + value,
    text = T(key);
  if (text !== key) return text;
  const words = value.replace(/_+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Хуудас бүрийн толгойн доор: CA-ийн хариу хүний хэлээр. */
export function EIDError({ error, T }: { error: unknown } & TP) {
  return (
    <Alert variant="danger" className="mt-3 max-w-[62ch]">
      {T(errorKey(error))}
    </Alert>
  );
}

/**
 * Хянах самбарын «Миний e-ID» таб — тоймын хэв (src/portals/me/home/cards.tsx):
 * хүний том карт гурван үйлдэлтэй, хажууд нь дөрвөн тоон карт, бүр өөрийн
 * хуудас руу.
 */
export function SummaryCards({ s, T }: { s: Summary } & TP) {
  const name = [s.lastName, s.firstName].filter(Boolean).join(" ") || s.personEtsi;
  const anim = appear(0);
  const of = (n: number, total: number) => (
    <>
      {n}
      <small className="text-base font-normal text-muted"> / {total}</small>
    </>
  );
  const stats: [string, ReactNode, string, ReactNode, ReactNode?][] = [
    ["/account/eid/certificates", <FileKey2 key="i" />, T("profile.eid.stat.certs_valid"), of(s.certificates.valid, s.certificates.total)],
    [
      "/account/eid/activity",
      <LogIn key="i" />,
      T("profile.eid.stat.auth"),
      s.activity.authentication,
      <p key="f" className="text-xs text-muted">
        {T("profile.eid.stat.sign")}: {s.activity.signature}
      </p>,
    ],
    ["/account/eid/devices", <Smartphone key="i" />, T("profile.eid.stat.devices"), of(s.devicesActive, s.devicesTotal)],
    ["/account/eid/representations", <Building2 key="i" />, T("profile.eid.stat.orgs"), s.representationCount],
  ];
  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Card padding="lg" className={cn("flex flex-col gap-5 md:col-span-2 xl:row-span-2", anim.className)} style={anim.style}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconChip>
              <Fingerprint />
            </IconChip>
            <h2 className="text-sm font-medium whitespace-nowrap text-foreground">{T("profile.eid.title")}</h2>
          </div>
          <Badge variant="subtle" tone="success" icon={<Fingerprint className="size-3" aria-hidden />}>
            {T("home.identity.verified")}
          </Badge>
        </div>
        <div className="flex min-w-0 items-center gap-4">
          <span aria-hidden className="initials grid size-16 shrink-0 place-items-center text-xl">
            {initialsOf(name)}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="truncate text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{name}</p>
            <p className="truncate font-mono text-sm text-muted">{s.personEtsi}</p>
            {s.familyName ? <p className="text-xs text-muted">{s.familyName}</p> : null}
          </div>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-2">
          <PillAction primary icon={<FileKey2 />} href="/account/eid/certificates">
            {T("profile.eid.tab.certificates")}
          </PillAction>
          <PillAction icon={<LogIn />} href="/account/eid/activity">
            {T("profile.eid.tab.activity")}
          </PillAction>
          <PillAction icon={<Baby />} href="/account/eid/children">
            {T("profile.eid.tab.children")}
          </PillAction>
        </div>
      </Card>
      {stats.map(([href, icon, label, value, footer], i) => (
        <Link
          key={href + label}
          href={href}
          className="block rounded-xl text-inherit no-underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <StatCard
            index={i + 1}
            icon={icon}
            label={label}
            value={value}
            footer={footer}
            className="h-full transition-colors hover:border-accent"
          />
        </Link>
      ))}
    </section>
  );
}

function Status({ error, empty, T }: { error: unknown; empty: boolean } & TP) {
  if (error) return <EIDError error={error} T={T} />;
  if (empty) return <p className={note}>{T("profile.eid.empty")}</p>;
  return null;
}

export function Certificates({ T }: TP) {
  const { data, error } = useResourceOnce(() => api.eidPerson<{ certificates: Cert[] }>("certificates"));
  if (!data && !error)
    return (
      <p className={note} role="status">
        {T("profile.loading")}
      </p>
    );
  const list = data?.certificates ?? [];
  return (
    <>
      <Status error={error} empty={!error && list.length === 0} T={T} />
      <ul className="profile__list">
        {list.map((c) => (
          <li key={c.serialNumber}>
            <div className="profile__row">
              <span className="profile__icon">
                <KeyRound />
              </span>
              <div className="profile__grow">
                <b>
                  {enumLabel(T, "profile.eid.cert.type.", c.type)}{" "}
                  <Pill tone={certTone(c.status)}>{enumLabel(T, "profile.eid.cert.status.", c.status)}</Pill>
                </b>
                <span>
                  {T("profile.eid.cert.valid")}: {day(c.notBefore)} — {day(c.notAfter)}
                </span>
              </div>
              <span className="profile__meta">{c.certificateLevel}</span>
            </div>
            <Facts
              items={[
                [T("profile.eid.cert.serial"), <code key="v">{c.serialNumber}</code>],
                [T("profile.eid.cert.level"), c.certificateLevel],
                [T("profile.eid.cert.device"), <code key="v">{c.documentNumber}</code>],
                [T("profile.eid.cert.issuer"), c.issuerDn],
              ]}
            />
            {/* DER нь нийтийн артефакт (OCSP/CRL, гарын үсэг бүрд хавсардаг) — desktop ESIGN-д хэрэгтэй. */}
            {c.certValue && (
              <Button asChild variant="link" size="sm" className="mt-2.5 h-auto px-0">
                <a download={`${c.type.toLowerCase()}-${c.serialNumber}.cer`} href={`data:application/pkix-cert;base64,${c.certValue}`}>
                  {T("profile.eid.cert.download")}
                </a>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export function Devices({ T }: TP) {
  const { data, error } = useResourceOnce(() => api.eidPerson<{ devices: Device[] }>("devices"));
  if (!data && !error)
    return (
      <p className={note} role="status">
        {T("profile.loading")}
      </p>
    );
  const list = data?.devices ?? [];
  return (
    <>
      <Status error={error} empty={!error && list.length === 0} T={T} />
      <ul className="profile__list">
        {list.map((d) => (
          <li key={d.documentNumber}>
            <div className="profile__row">
              <span className="profile__icon">
                <Smartphone />
              </span>
              <div className="profile__grow">
                <b>
                  {d.platform === "APNS" ? "iOS" : d.platform === "FCM" ? "Android" : d.platform || "—"}{" "}
                  <Pill tone={d.active ? "success" : "neutral"}>
                    {T(d.active ? "profile.eid.device.active" : "profile.eid.device.inactive")}
                  </Pill>
                </b>
                <span>
                  {T("profile.eid.device.enrolled")} {moment(d.enrolledAt)}
                  {d.deactivatedAt && ` · ${T("profile.eid.device.deactivated")} ${moment(d.deactivatedAt)}`}
                </span>
              </div>
            </div>
            <Facts
              items={[
                [T("profile.eid.cert.device"), <code key="v">{d.documentNumber}</code>],
                ...(d.pushTopic ? [[T("profile.eid.device.app"), <code key="v">{d.pushTopic}</code>] as [string, ReactNode]] : []),
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

export function ActivityList({ T }: TP) {
  const [flow, setFlow] = useState("");
  const [pages, setPages] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const LIMIT = 20;
  // Each load takes a number; only the latest may write. Switching the filter
  // while a page is on its way used to let the old filter's answer land on the
  // new filter's list.
  const latest = useRef(0);
  function load(offset: number, f: string) {
    const mine = ++latest.current;
    setLoading(true);
    setError(null);
    api
      .eidPerson<ActivityPage>("activity", `?limit=${LIMIT}&offset=${offset}${f ? "&flow=" + f : ""}`)
      .then((p) => {
        if (mine !== latest.current) return;
        setPages((prev) => (offset ? [...prev, ...p.sessions] : p.sessions));
        setTotal(p.total);
      })
      .catch((e) => {
        if (mine === latest.current) setError(e);
      })
      .finally(() => {
        if (mine === latest.current) setLoading(false);
      });
  }
  useEffect(() => {
    setPages([]);
    setError(null);
    load(0, flow);
  }, [flow]);
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {["", "AUTHENTICATION", "SIGNATURE"].map((f) => (
          <Button key={f} size="sm" variant={flow === f ? "secondary" : "outline"} aria-pressed={flow === f} onClick={() => setFlow(f)}>
            {f ? T("profile.eid.activity.flow." + f) : T("profile.eid.activity.all")}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">{T("profile.eid.activity.note")}</p>
      <Status error={error} empty={!error && !loading && pages.length === 0} T={T} />
      <ul className="profile__list">
        {pages.map((a, i) => (
          <li key={a.sessionId || i}>
            <div className="profile__row">
              <span className="profile__icon">{a.flow === "SIGNATURE" ? <PenLine /> : <LogIn />}</span>
              <div className="profile__grow">
                <b>
                  {enumLabel(T, "profile.eid.activity.flow.", a.flow)}{" "}
                  <Pill tone={a.outcome === "OK" ? "success" : "danger"}>{enumLabel(T, "profile.eid.activity.outcome.", a.outcome)}</Pill>
                </b>
                <span>{[a.subsystemName || a.rpName, a.docText, a.interactionType].filter(Boolean).join(" · ") || "—"}</span>
              </div>
              <span className="profile__meta">
                {moment(a.timestamp)}
                {a.clientIp && <small>{a.clientIp}</small>}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {pages.length < total && (
        <Button variant="link" size="sm" className="mt-2.5 px-0" loading={loading} onClick={() => load(pages.length, flow)}>
          {T("profile.eid.activity.more")} ({pages.length}/{total})
        </Button>
      )}
    </>
  );
}

export function Children({ T }: TP) {
  const { data, error } = useResourceOnce(() => api.eidPerson<{ children: Child[] }>("children"));
  if (!data && !error)
    return (
      <p className={note} role="status">
        {T("profile.loading")}
      </p>
    );
  const list = data?.children ?? [];
  return (
    <>
      <Status error={error} empty={!error && list.length === 0} T={T} />
      <ul className="profile__list">
        {list.map((c) => (
          <li key={c.etsi}>
            <div className="profile__row">
              <span className="profile__icon">
                <Baby />
              </span>
              <div className="profile__grow">
                <b>
                  {c.name}{" "}
                  <Pill tone={c.registered ? "success" : "warning"}>
                    {T(c.registered ? "profile.eid.child.registered" : "profile.eid.child.pending")}
                  </Pill>
                </b>
                <span>
                  <code>{c.regNo}</code>
                  {c.birthDate && ` · ${T("profile.eid.child.birth")} ${c.birthDate}`}
                  {c.certNotAfter && ` · ${T("profile.eid.child.until")} ${day(c.certNotAfter)}`}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Representations({ T }: TP) {
  const { data, error } = useResourceOnce(() => api.eidPerson<{ representations: Rep[] }>("representations"));
  if (!data && !error)
    return (
      <p className={note} role="status">
        {T("profile.loading")}
      </p>
    );
  const list = data?.representations ?? [];
  return (
    <>
      <Status error={error} empty={!error && list.length === 0} T={T} />
      <ul className="profile__list">
        {list.map((r) => (
          <li key={r.orgEtsi}>
            <div className="profile__row">
              <span className="profile__icon">
                <Building2 />
              </span>
              <div className="profile__grow">
                <b>
                  {r.orgName} <Pill tone="neutral">{enumLabel(T, "profile.eid.rep.right.", r.rightType)}</Pill>
                </b>
                <span>{[r.orgNameEn, r.role && `${T("profile.eid.rep.role")}: ${r.role}`].filter(Boolean).join(" · ") || <>&nbsp;</>}</span>
              </div>
              <span className="profile__meta">
                {day(r.validFrom)} — {r.validTo ? day(r.validTo) : T("profile.eid.rep.open_ended")}
                <small>{enumLabel(T, "profile.eid.rep.source.", r.source)}</small>
              </span>
            </div>
            <Facts
              items={[
                [T("profile.eid.rep.register"), <code key="v">{r.orgRegister}</code>],
                ["ETSI", <code key="v">{r.orgEtsi}</code>],
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
