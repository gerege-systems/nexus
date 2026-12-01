"use client";

import { Storage } from "@/features/integrations/storage";

/** «Миний тохиргоо» › «Файлын сан»: the person's own, in their home (auth.RequireAdminOrOwnHome). */
export default function MyStoragePage() {
  return <Storage connections="/account/settings/integrations" />;
}
