"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import { api, type MyNotification, type PersonApp, type ProfileDashboard } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import type { Profile } from "@/features/profile/types";

export interface PersonHomeData {
  profile: Profile | null;
  /** The page's one fatal failure: without the profile there is no home to draw. */
  error: string;
  /** GET /person/apps; null until it answered. A failure reads as "holds nothing". */
  apps: PersonApp[] | null;
  dashboard: ProfileDashboard | null;
  /**
   * The dashboard's own failure, kept apart from `error`: the header and the
   * identities come from GET /profile and have nothing to do with whether
   * GET /profile/dashboard answered, so a hiccup there must not blank a page
   * that otherwise loaded — only the activity card shows it.
   */
  dashboardError: string;
  /** null while loading, and when the request failed — the card is then left out. */
  notifications: MyNotification[] | null;
  setProfile: (update: (profile: Profile) => Profile) => void;
  setNotifications: (update: (items: MyNotification[]) => MyNotification[]) => void;
  /** Everything again, the profile included (after an eID link, say). */
  load: () => Promise<void>;
  /** The live update: activity and notifications, failures ignored. */
  refresh: () => Promise<void>;
}

/**
 * What the person's home reads about the person, in the order it needs it.
 *
 * The profile and the person's apps come first and together: the apps decide
 * the page's shape (with the wallet's cards or without), so nothing about the
 * wallet is asked until /person/apps has said the person holds it. Activity
 * and notifications follow and fill their cards when they arrive.
 */
export function usePersonHome(): PersonHomeData {
  const { t } = useI18n();
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [apps, setApps] = useState<PersonApp[] | null>(null);
  const [dashboard, setDashboard] = useState<ProfileDashboard | null>(null);
  const [dashboardError, setDashboardError] = useState("");
  const [notifications, setNotificationsState] = useState<MyNotification[] | null>(null);

  const readActivity = useCallback(
    async (quiet: boolean) => {
      const [nextDashboard, nextNotifications] = await Promise.allSettled([api.profileDashboard(), api.getMyNotifications()]);
      if (nextDashboard.status === "fulfilled") {
        setDashboard(nextDashboard.value);
        setDashboardError("");
      } else if (!quiet) {
        setDashboardError(describeError(nextDashboard.reason, t));
      }
      if (nextNotifications.status === "fulfilled")
        setNotificationsState(Array.isArray(nextNotifications.value?.items) ? nextNotifications.value.items : []);
      else if (!quiet) setNotificationsState(null);
    },
    [t],
  );

  const load = useCallback(async () => {
    const [nextProfile, nextApps] = await Promise.allSettled([api.profile(), api.listPersonApps()]);
    if (nextProfile.status === "rejected") {
      setError(describeError(nextProfile.reason, t));
      return;
    }
    setProfileState(nextProfile.value as Profile);
    // Anything but a list — a failure, an older core — reads as "holds nothing": the home without the wallet.
    setApps(nextApps.status === "fulfilled" && Array.isArray(nextApps.value) ? nextApps.value : []);
    setError("");
    await readActivity(false);
  }, [readActivity, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(() => readActivity(true), [readActivity]);
  const setProfile = useCallback((update: (profile: Profile) => Profile) => setProfileState((p) => (p ? update(p) : p)), []);
  const setNotifications = useCallback(
    (update: (items: MyNotification[]) => MyNotification[]) => setNotificationsState((items) => (items ? update(items) : items)),
    [],
  );

  return { profile, error, apps, dashboard, dashboardError, notifications, setProfile, setNotifications, load, refresh };
}
