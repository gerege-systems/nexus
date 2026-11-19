/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Fill a form in from the person's own profile details (migration 00205): a question that names a
// code (`person.phone`, …) starts with the person's value, which they then only check. What they
// already typed is never overwritten. Shared: any form a person fills in can use it.

import { useEffect } from "react";

import { request } from "@/shared/api/request";

export function useProfilePrefill(
  fields: { key: string; code?: string }[] | undefined,
  enabled: boolean,
  setAnswers: (update: (answers: Record<string, string>) => Record<string, string>) => void,
) {
  const linked = (fields ?? []).filter((f) => f.code);
  const codes = linked.map((f) => `${f.key}=${f.code}`).join(",");
  useEffect(() => {
    if (!enabled || !codes) return;
    let alive = true;
    request<{ values: { code: string; value: string }[] | null }>("/profile-details/me").then(
      (r) => {
        if (!alive) return;
        const mine = new Map((r.values ?? []).map((v) => [v.code, v.value]));
        const prefill: Record<string, string> = {};
        for (const pair of codes.split(",")) {
          const [key, code] = pair.split("=");
          const value = mine.get(code);
          if (value) prefill[key] = value;
        }
        setAnswers((answers) => ({ ...prefill, ...answers }));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [enabled, codes, setAnswers]);
}
