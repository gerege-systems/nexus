"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A console app's own page (nexus.ConsolePageServer): /cp/apps/<slug>/<rest>
 * frames /r/cp/<slug>/<rest>, served behind the same operator gate as the
 * app's API. The console has no tenant.
 */

import { useParams } from "next/navigation";
import ModuleFrame from "@/components/ModuleFrame";

export default function ConsoleAppFramePage() {
  const { slug, rest } = useParams<{ slug: string; rest?: string[] }>();
  return <ModuleFrame segments={["cp", slug, ...(rest ?? [])]} tenant="" />;
}
