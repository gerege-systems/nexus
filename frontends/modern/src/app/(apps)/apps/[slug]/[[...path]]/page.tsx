"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * /apps/<slug>/…: a package app's screens (shared/package-screen). The menu
 * points here (internal/workspace/menu). docs/PACKAGES.md.
 */

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { PackageScreen } from "@/shared/package-screen";

// useSearchParams wants a boundary to suspend in.
export default function PackagePage() {
  return (
    <Suspense>
      <Package />
    </Suspense>
  );
}

function Package() {
  const { slug, path } = useParams<{ slug: string; path?: string[] }>();
  const query = useSearchParams().toString();
  return <PackageScreen slug={slug} sub={"/" + (path ?? []).map(encodeURIComponent).join("/") + (query ? "?" + query : "")} />;
}
