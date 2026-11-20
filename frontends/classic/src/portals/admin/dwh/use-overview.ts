"use client";

import { useCallback, useEffect, useState } from "react";

import { cp, type DwhOverview } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

/** The warehouse's overview, read once and again on request (after a reload). */
export function useOverview() {
  const { t } = useI18n();
  const [overview, setOverview] = useState<DwhOverview | null>(null);
  const [failure, setFailure] = useState("");
  const load = useCallback(async () => {
    try {
      setOverview(await cp.dwhOverview());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);
  return { overview, failure, reload: load };
}
