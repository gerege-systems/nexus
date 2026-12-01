"use client";

import { useParams } from "next/navigation";
import { TenantPickList } from "@/portals/admin/console/pick-list";
import { PickedTabs } from "@/portals/admin/console/picked-tabs";

// An organisation opens beside the list of them (no «back»): the list left, the organisation and its usage as two tabs.
export default function Layout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <TenantPickList current={id} />
      <div className="flex min-w-0 flex-col gap-4">
        <PickedTabs base={`/cp/tenants/${id}`} />
        {children}
      </div>
    </div>
  );
}
