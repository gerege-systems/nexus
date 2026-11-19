"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";

/**
 * «Мэдээлэл ба хуваалцалт» is part of the profile now (2026-11-14): a person's «Миний мэдээлэл», an
 * organisation's «Байгууллагын мэдээлэл»; its requests are «Харилцагчид» › «Хүсэлт». Which one is the
 * workspace's, so this is not a next.config redirect.
 */
export default function ProfileDetailsMoved() {
  const router = useRouter();
  const { me } = useAccess();
  useEffect(() => {
    if (me) router.replace(isHome({ kind: me.workspace_kind }) ? "/account/profile" : "/settings/general");
  }, [me, router]);
  return null;
}
