"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A compiled module's own page inside the workspace shell. The menu points an
 * entry with MenuDefinition.Frame here (internal/workspace/menu): /apps/frame/
 * <slug>/… frames /r/<slug>/…; a person page is /account/frame/<slug>/… (app/my).
 */

import { useParams } from "next/navigation";
import { Spinner } from "@gerege-systems/ui";
import ModuleFrame from "@/components/ModuleFrame";
import { useAccess } from "@/lib/access";

export default function ModuleFramePage() {
  const { path } = useParams<{ path: string[] }>();
  const { ready, me } = useAccess();
  // Wait for the tenant, so the frame opens once rather than again when it lands.
  if (!ready) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center" role="status">
        <Spinner decorative />
      </div>
    );
  }
  return <ModuleFrame segments={path} tenant={me?.tenant_id ?? ""} />;
}
