"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { ErrorState, Skeleton } from "@gerege-systems/ui";
import { usePersonHome } from "@/features/home/use-person-home";
import { WorkHome } from "./work-home";

/** «Work»'s page: a new task at /work, a kept one at /work/t/<id>. */
export function WorkPage({ taskId }: { taskId?: string }) {
  const home = usePersonHome();
  if (home.error) return <ErrorState variant="generic" description={home.error} onRetry={() => void home.load()} />;
  if (!home.profile || home.apps === null) return <Skeleton variant="card" className="mx-auto mt-16 h-40 w-full max-w-[800px]" />;
  return <WorkHome key={taskId || "new"} home={home} taskId={taskId} />;
}
