"use client";

import { Storage } from "@/features/integrations/storage";

/** «Миний тохиргоо» › «Storage»: the person's own connected Drives, in their home (auth.RequireAdminOrOwnHome). */
export default function MyStoragePage() {
  return <Storage connections="/account/settings/integrations" />;
}
