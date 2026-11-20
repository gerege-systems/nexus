"use client";

import { Storage } from "@/features/integrations/storage";
import { useOrgPath } from "@/shell/access";

/** «Файлын сан»: the connected Drives, Dropbox and Meet, and the Drives' files (features/integrations/storage). */
export default function StoragePage() {
  const orgPath = useOrgPath();
  return <Storage connections={orgPath("/org/settings/integrations")} />;
}
