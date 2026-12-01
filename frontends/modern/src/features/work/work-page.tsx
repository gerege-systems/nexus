"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { usePersonHome } from "@/portals/me/home/use-person-home";
import { WorkHome } from "./work-home";

/** «Work»'s page: a new task at /work, a kept one at /work/t/<id>. */
export function WorkPage({ taskId }: { taskId?: string }) {
  // The address's ?ask= is read on the client only (useSearchParams), so the page waits for it.
  return (
    <Suspense fallback={null}>
      <WorkTaskPage taskId={taskId} />
    </Suspense>
  );
}

function WorkTaskPage({ taskId }: { taskId?: string }) {
  const home = usePersonHome();
  // A task handed over from elsewhere in Work («Агентад даатгах», «Засуулах»): its words wait in the box.
  const params = useSearchParams();
  const ask = params.get("ask") || undefined;
  // A task started from a project in the sidebar (/work?project=…) is filed in it.
  const project = params.get("project") || undefined;
  if (home.error) return <ErrorState variant="generic" description={home.error} onRetry={() => void home.load()} />;
  if (!home.profile || home.apps === null) return <Skeleton variant="card" className="mt-16 h-40 w-full" />;
  return <WorkHome key={taskId || ask || project || "new"} home={home} taskId={taskId} handed={ask} project={project} />;
}
