/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Outbound integrations: Google Drive, Dropbox, Google Meet, webhooks and the
// delivery log behind them. Core (internal/workspace/integration): the
// platform holds the credentials and the OAuth dance; the OAuth clients are
// the operator's, set in the console.

import { request } from "../../shared/api/client";

export type IntegrationProvider =
  "webhook" | "government" | "payment" | "custom_rest" | "google_drive" | "dropbox" | "google_meet" | "tokenhub";

export interface Integration {
  id: string;
  provider: IntegrationProvider;
  name: string;
  target_url: string;
  /** The administrator's intent. A failure is reported in last_error and does
   *  not switch the connector off. */
  status: "ACTIVE" | "INACTIVE";
  config: Record<string, string>;
  account_label: string;
  /** True once an OAuth grant is stored. The token itself never comes back. */
  connected: boolean;
  connected_at?: string;
  last_ping_at?: string;
  last_error?: string;
  capabilities: string[];
  created_at: string;
  updated_at: string;
}

export interface DriveFile {
  id: string;
  name: string;
  mime_type: string;
  size?: string;
  modified_at: string;
  url?: string;
}

export interface IntegrationInput {
  provider: IntegrationProvider;
  name: string;
  target_url?: string;
  /** Write-only. Left blank on an update it means "unchanged", not "clear it". */
  secret_key?: string;
  status?: string;
  config?: Record<string, string>;
}

export const integrationsApi = {
  getIntegrations: () => request<Integration[]>("/integrations"),

  // Which providers this deployment can actually offer. A provider whose OAuth
  // client was never configured comes back unavailable with the reason, so the
  // screen can say why instead of showing a form that cannot work.
  getIntegrationProviders: () =>
    request<{
      providers: Array<{
        provider: IntegrationProvider;
        oauth: boolean;
        capabilities: string[];
        available: boolean;
        reason?: string;
      }>;
      encryption_configured: boolean;
      redirect_uri: string;
    }>("/integrations/providers"),

  registerIntegration: (data: IntegrationInput) => request<Integration>("/integrations", { method: "POST", body: JSON.stringify(data) }),

  updateIntegration: (id: string, data: IntegrationInput) =>
    request<Integration>(`/integrations/${id}`, { method: "PUT", body: JSON.stringify(data) }),

  deleteIntegration: (id: string) => request<{ status: string }>(`/integrations/${id}`, { method: "DELETE" }),

  // Starts the OAuth grant. The answer is the provider URL to send the
  // administrator to; the callback lands back on the settings screen.
  connectIntegration: (id: string) => request<{ authorization_url: string }>(`/integrations/${id}/connect`, { method: "POST" }),
  // A connected Token Hub's money, in ₮ (balance absent when a Token Hub workspace pays).
  tokenHubUsage: (id: string) =>
    request<{ account: string; workspace?: string; balance_mnt?: number; month_mnt: number; month_requests: number }>(
      `/integrations/${id}/usage`,
    ),

  disconnectIntegration: (id: string) => request<{ status: string }>(`/integrations/${id}/disconnect`, { method: "POST" }),

  // The Drive card's files dialog. drive.file grant: only what this platform put there.
  driveFiles: (id: string) => request<{ folder: string; files: DriveFile[] }>(`/integrations/${id}/files`),
  driveFile: (id: string, fileID: string) => request<Blob>(`/integrations/${id}/files/${encodeURIComponent(fileID)}`, { as: "blob" }),
  driveUpload: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file, file.name);
    return request<{ url?: string }>(`/integrations/${id}/files`, { method: "POST", body: form, timeout: false });
  },

  // What has recently left the platform. A signed document reaching an outside
  // account is a disclosure, and this is the record of it.
  getIntegrationDeliveries: (limit = 50) =>
    request<
      Array<{
        id: string;
        integration_id: string;
        kind: string;
        reference: string;
        outcome: "OK" | "FAILED";
        detail?: string;
        external_id?: string;
        external_url?: string;
        created_at: string;
      }>
    >(`/integrations/deliveries?limit=${limit}`),
};
