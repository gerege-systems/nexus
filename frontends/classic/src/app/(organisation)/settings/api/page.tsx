"use client";

import { ApiWebhookPage } from "@/features/integrations/api-webhook";
import { AdminOnly, useAccess } from "@/shell/permissions";

/** «Байгууллагын тохиргоо» › «API ба Webhook»: an administrator's, as the APIs behind it are. */
export default function Page() {
  const { loading, isAdmin } = useAccess();
  if (loading) return null;
  return isAdmin ? <ApiWebhookPage /> : <AdminOnly />;
}
