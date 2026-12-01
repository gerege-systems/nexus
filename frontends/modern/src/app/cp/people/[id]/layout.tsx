"use client";

import { useParams } from "next/navigation";
import { PersonPickList } from "@/portals/admin/console/pick-list";

// A person opens beside the list of people (no «back»).
export default function Layout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <PersonPickList current={id} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
