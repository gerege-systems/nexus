"use client";

import { ErrorState, Skeleton } from "@gerege-systems/ui";
import { usePersonHome } from "@/features/home/use-person-home";
import { WorkHome } from "@/features/work/work-home";

/** «Work» — a dashboard of its own (src/features/work): hand the assistant a task. */
export default function WorkPage() {
  const home = usePersonHome();
  if (home.error) return <ErrorState variant="generic" description={home.error} onRetry={() => void home.load()} />;
  if (!home.profile || home.apps === null) return <Skeleton variant="card" className="mx-auto mt-16 h-40 w-full max-w-[800px]" />;
  return <WorkHome home={home} />;
}
