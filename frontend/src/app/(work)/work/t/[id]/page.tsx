"use client";

import { useParams } from "next/navigation";
import { WorkPage } from "@/features/work/work-page";

/** One kept task of «Work» (backend person/work.go). */
export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <WorkPage taskId={id} />;
}
