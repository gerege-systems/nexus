"use client";

import { useParams } from "next/navigation";
import { WorkPageView } from "@/features/work/pages";

/** One page of «Work» (backend person/work_tools.go). */
export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <WorkPageView id={id} />;
}
