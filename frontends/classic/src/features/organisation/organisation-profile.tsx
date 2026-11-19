"use client";

import { ProfileDetails } from "@/features/profile-detail/profile-detail";
import { useResource } from "@/shared/hooks/use-resource";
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
 * «Байгууллагын мэдээлэл»: the organisation's record from the state register (./core-sync), then every
 * detail of it, how complete, edited in place by its administrators (features/profile-detail).
 */
export default function OrganisationPage() {
  const { isAdmin: canManage } = useAccess();
  const org = useResource(() => api.getOrganisation(), { initial: null as Organisation | null });
  return (
    <div className="flex flex-col gap-4">
      {canManage && org.data ? <CoreSync registered={!!org.data.registration_number} onSynced={() => void org.reload()} /> : null}
      <ProfileDetails />
    </div>
  );
}
