"use client";

import Link from "next/link";
import { Check, Pencil } from "lucide-react";

import { Button, Skeleton, cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { profileCompleteness } from "@/shared/org-profile";
import { useResource } from "@/shared/hooks/use-resource";
import { ProfileOverview } from "@/shared/profile-overview";
import { api } from "@/shell/api";
import { useAccess } from "@/shell/permissions";
import { CoreSync } from "./core-sync";

/**
 * The organisation as it is, rather than as it is labelled.
 *
 * The name in the sidebar has always existed; none of the rest has, and every
 * app that has to print who this organisation is — a signed document, an
 * invoice, a request to a ministry — has been going without it.
 */
type Organisation = Awaited<ReturnType<typeof api.getOrganisation>>;

// Grouped the way somebody fills them in, not the way they are stored.
export const GROUPS: Array<{ title: string; fields: Array<{ key: keyof Organisation; label: string; placeholder?: string }> }> = [
  {
    title: "core.group.identity",
    fields: [
      { key: "name", label: "core.field.name" },
      { key: "legal_name", label: "core.field.legal_name" },
      { key: "registration_number", label: "core.field.registration_number", placeholder: "1234567" },
      { key: "tax_number", label: "core.field.tax_number", placeholder: "1234567" },
    ],
  },
  {
    title: "core.group.address",
    fields: [
      { key: "province", label: "core.field.province" },
      { key: "district", label: "core.field.district" },
      { key: "khoroo", label: "core.field.khoroo" },
      { key: "address_line", label: "core.field.address_line" },
      { key: "postal_code", label: "core.field.postal_code", placeholder: "14200" },
    ],
  },
  {
    title: "core.group.contact",
    fields: [
      { key: "phone", label: "base.field.phone", placeholder: "+976 ····-····" },
      { key: "email", label: "base.field.email", placeholder: "info@…" },
      { key: "website", label: "core.field.website", placeholder: "https://" },
      { key: "logo_url", label: "core.field.logo_url", placeholder: "https://…/logo.png" },
    ],
  },
];

/**
 * «Байгууллагын профайл»: every detail of the organisation on one card — its record and what
 * «Мэдээлэл ба хуваалцалт» holds. Shown here, edited there (features/profile-detail), the one place.
 */
export default function OrganisationPage() {
  const { t } = useI18n();
  const { isAdmin: canManage } = useAccess();
  const org = useResource(() => api.getOrganisation(), { initial: null as Organisation | null });
  if (!org.data) return <Skeleton variant="card" className="h-64" />;
  const progress = profileCompleteness(org.data);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      {canManage ? (
        <div className="lg:col-span-2">
          <CoreSync registered={!!org.data.registration_number} onSynced={() => void org.reload()} />
        </div>
      ) : null}
      <ProfileOverview party="organisation" name={org.data.legal_name || org.data.name} highlights="all" owns={canManage} />
      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        <section className="flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-5">
          <div className="flex items-center gap-3.5">
            <span
              className="grid size-16 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(${progress.filled === progress.total ? "var(--color-success-solid)" : "var(--color-warning-solid)"} 0 ${progress.percent}%, var(--background-muted) ${progress.percent}% 100%)`,
              }}
            >
              <span className="grid size-12 place-items-center rounded-full bg-surface text-sm font-extrabold text-foreground">
                {progress.percent}%
              </span>
            </span>
            <span className="flex flex-col gap-0.5">
              <b className="text-[15px] text-foreground">{t("core.profile.completeness")}</b>
              <span className="text-xs text-subtle">{t("core.profile.filled", { total: progress.total, n: progress.filled })}</span>
            </span>
          </div>
          <ul className="flex flex-col gap-0.5">
            {progress.items.map((item) => (
              <li
                key={item.id}
                className={cn("flex items-center gap-2.5 px-1 py-[7px] text-[13px]", item.done ? "org-faint" : "text-foreground")}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] text-white",
                    item.done ? "border-success-solid bg-success-solid" : "border-warning-border bg-surface dark:border-line-strong",
                  )}
                >
                  {item.done ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
                </span>
                {t(item.label)}
              </li>
            ))}
          </ul>
        </section>
        {/* Edited in one place: «Мэдээлэл ба хуваалцалт» (features/profile-detail). */}
        {canManage && (
          <Button asChild className="h-11 w-full rounded-full" leadingIcon={<Pencil />}>
            <Link href="/account/profile-details">{t("details.action.edit")}</Link>
          </Button>
        )}
      </aside>
    </div>
  );
}
