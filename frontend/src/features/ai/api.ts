/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The assistant. Its data sources are being pulled out of the core.

import { request } from "../../shared/api/client";

/** A change on a connected service the assistant asked to make: nothing is changed until it is sent back as `confirm`. */
export interface PendingCall {
  id: string;
  connector: string;
  tool: string;
  args: Record<string, unknown> | null;
  expires_at: string;
}

export const aiApi = {
  chatAI: (data: {
    prompt?: string;
    lang?: string;
    history?: Array<{ role: "user" | "model"; text: string }>;
    audio?: { mime: string; data: string };
    confirm?: PendingCall;
  }) =>
    request<{ answer: string; reply: string; steps?: Array<{ tool: string }>; degraded?: boolean; confirm?: PendingCall }>("/ai/chat", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // The shared prompts and the knowledge base are administered in the console
  // now — /api/platform/v1/assistant — because they belong to the deployment
  // rather than to any one organisation.

  getAIForecast: () =>
    request<
      Array<{
        product_id: string;
        sku: string;
        product_name: string;
        current_stock: number;
        recommended_min: number;
        reorder_alert: boolean;
        suggested_reorder: number;
      }>
    >("/ai/stock-forecast"),
};
