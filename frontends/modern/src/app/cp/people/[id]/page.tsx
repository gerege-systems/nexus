"use client";

/**
 * One person, in «Байгууллага, хүн»'s middle (esign's c7): one sentence, then three small parts — where they are a
 * member, how they sign in, where they are signed in now — and every time an operator looked at the platform as
 * them: they are entitled to that answer, and the operator reading this is the one who has to give it. «Одоо» is
 * places/person-now: «Дотор нь орж харах» and the help desk's actions.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { cp, type PersonDetail } from "@/portals/admin/console/api";
import { Facts, MidHead, Sentence, before, k } from "@/portals/admin/console/places/kit";
import { PersonNow } from "@/portals/admin/console/places/person-now";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, formatMoment } from "@/shared/datetime";
import { useBrand } from "@/shared/brand-context";

export default function Person() {
  const { t } = useI18n();
  const { eid } = useBrand();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    try {
      setPerson(await cp.person(id));
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure) {
    return (
      <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
        {failure}
      </p>
    );
  }
  if (!person) {
    return (
      <div role="status" aria-busy="true" className="space-y-3 py-4">
        <span className="sr-only">{t("base.message.loading")}</span>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const sentence = [
    t(k(person.verified ? "cp.x.p_verified" : "cp.x.p_unverified"), { eid: eid.name }),
    person.memberships.length ? t(k("cp.x.p_member"), { n: String(person.memberships.length) }) : t(k("cp.x.p_homeless")),
    person.locked_until ? t(k("cp.x.p_locked")) : person.open_sessions.length ? t(k("cp.x.p_signed_in")) : t(k("cp.x.p_signed_out")),
    person.active ? "" : t("cp.state.disabled"),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <MidHead
        title={person.name || person.email}
        sub={[person.email, t(k("cp.x.registered"), { date: formatDay(person.created_at) })].filter(Boolean).join(" · ")}
      />
      <Sentence>{sentence}</Sentence>
      <Facts
        title={t(k("cp.x.p_where"))}
        rows={
          person.memberships.length
            ? person.memberships.map((m) => ({
                key: m.tenant_id,
                k: (
                  <Link href={`/cp/tenants/${m.tenant_id}`} className="text-foreground hover:underline">
                    {m.tenant_name}
                  </Link>
                ),
                v: m.roles.length ? m.roles.join(", ") : "—",
                v2: formatDay(m.joined_at),
              }))
            : [{ k: t("cp.message.no_organisations"), v: "" }]
        }
      />
      <Facts
        title={t(k("cp.x.p_how"))}
        rows={
          person.identities.length
            ? person.identities.map((identity) => ({
                key: `${identity.kind}:${identity.subject}`,
                k: identity.kind === "eid" ? eid.name : identity.kind,
                v: <span className="font-mono text-[length:var(--t-12)]">{identity.detail || identity.subject}</span>,
                v2: identity.last_seen_at ? before(t, identity.last_seen_at) : formatDay(identity.linked_at),
              }))
            : [{ k: t("cp.message.password_only"), v: "" }]
        }
      />
      <Facts
        title={t(k("cp.x.p_now"))}
        rows={
          person.open_sessions.length
            ? person.open_sessions.map((session, index) => ({
                key: String(index),
                k: session.tenant_id
                  ? person.memberships.find((m) => m.tenant_id === session.tenant_id)?.tenant_name || session.tenant_id
                  : t(k("cp.x.p_personal")),
                v: session.last_seen_at ? before(t, session.last_seen_at) : formatMoment(session.created_at),
                v2: t(k("cp.x.until"), { date: formatMoment(session.expires_at) }),
              }))
            : [{ k: t("cp.message.no_sessions"), v: "" }]
        }
      />
      <Facts
        title={t("cp.section.impersonations")}
        rows={person.impersonations.map((visit, index) => ({
          key: String(index),
          k: visit.operator_email,
          v: visit.reason,
          v2: formatMoment(visit.created_at),
        }))}
      />
      <PersonNow person={person} onDone={() => void load()} />
    </div>
  );
}
