"use client";

import { ApiWebhookPage } from "@/features/integrations/api-webhook";

// «Миний тохиргоо» › «API ба Webhook»: the person's own keys and webhook, in their home
// (the APIs let a home's owner through: auth.RequirePermissionOrOwnHome, RequireAdminOrOwnHome).
export default ApiWebhookPage;
