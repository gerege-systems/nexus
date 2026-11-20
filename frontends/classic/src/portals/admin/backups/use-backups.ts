"use client";

import { useCallback, useEffect, useState } from "react";

import { cp, type BackupEntry, type Overview } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { usePoll } from "@/shared/hooks/use-poll";
import { useI18n } from "@/shared/i18n";

// A restore test older than this is a warning: the health screen says the same.
export const RESTORE_TEST_DAYS = 30;
// A nightly backup older than this has missed a night.
export const BACKUP_HOURS = 26;

/** The backup history and its status, read again a minute apart. */
export function useBackups() {
  const { t } = useI18n();
  const [history, setHistory] = useState<BackupEntry[] | null>(null);
  const [status, setStatus] = useState<Overview["backups"] | null>(null);
  const [failure, setFailure] = useState("");
  const load = useCallback(async () => {
    try {
      const answer = await cp.backups(200);
      setHistory(answer.backups);
      setStatus(answer.status);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);
  // Not while the tab is hidden (src/shared/hooks/use-poll).
  usePoll(load, 60_000);
  return { history, status, failure, reload: load };
}

/** Whole days since a moment, or null when there was none. */
export function daysSince(at: string | null | undefined, now = Date.now()): number | null {
  if (!at) return null;
  return Math.floor((now - new Date(at).getTime()) / 86_400_000);
}

/** Hours since a moment, or null. */
export function hoursSince(at: string | null | undefined, now = Date.now()): number | null {
  if (!at) return null;
  return (now - new Date(at).getTime()) / 3_600_000;
}

/** How long a run took, or null while it has not finished. */
export function duration(entry: BackupEntry): string | null {
  if (!entry.finished_at) return null;
  const seconds = Math.max(0, Math.round((new Date(entry.finished_at).getTime() - new Date(entry.started_at).getTime()) / 1000));
  return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;
}

export const asMB = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(2)} GB` : `${value.toFixed(1)} MB`);
