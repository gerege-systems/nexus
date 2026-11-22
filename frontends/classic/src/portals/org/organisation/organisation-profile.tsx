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
