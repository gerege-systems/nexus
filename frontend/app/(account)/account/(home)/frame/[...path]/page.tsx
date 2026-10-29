"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A compiled module's person page inside the shell: /account/frame/<slug>/… frames
 * /r/me/<slug>/… (internal/workspace/menu framePath). An organisation's are
 * /apps/frame/<slug>/….
 */

import { useParams } from "next/navigation";
import { Spinner } from "@gerege-systems/ui";
import ModuleFrame from "@/components/ModuleFrame";
import { useAccess } from "@/lib/access";

export default function PersonFramePage() {
  const { path } = useParams<{ path: string[] }>();
  const { ready, me } = useAccess();
  if (!ready) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center" role="status">
        <Spinner decorative />
      </div>
    );
  }
  return <ModuleFrame segments={["me", ...path]} tenant={me?.tenant_id ?? ""} />;
}
