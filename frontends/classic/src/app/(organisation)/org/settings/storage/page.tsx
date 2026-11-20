"use client";

import { Storage } from "@/features/integrations/storage";

/** «Файлын сан»: the connected Drives, Dropbox and Meet, and the Drives' files (features/integrations/storage). */
export default function StoragePage() {
  return <Storage connections="/org/settings/integrations" />;
}
