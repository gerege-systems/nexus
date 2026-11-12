"use client";

import { Storage } from "@/features/integrations/storage";

/** «Storage»: the files in the workspace's connected Google Drives (features/integrations/storage). */
export default function StoragePage() {
  return <Storage connections="/settings/integrations" />;
}
