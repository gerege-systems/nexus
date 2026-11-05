"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText, Folder, Upload } from "lucide-react";
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { integrationsApi, type DriveFile } from "./api";

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

function size(bytes?: string) {
  const n = Number(bytes);
  if (!n) return "";
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** The connected Google Drive's files: list, open, download, and save a new one. */
export function DriveFilesDialog({ integrationID, onClose }: { integrationID: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!integrationID) return;
    setFailed(false);
    try {
      const listing = await integrationsApi.driveFiles(integrationID);
      setFolder(listing.folder);
      setFiles(listing.files);
    } catch {
      setFiles([]);
      setFailed(true);
    }
  }, [integrationID]);

  useEffect(() => {
    setFiles(null);
    void load();
  }, [load]);

  async function run(key: string, work: () => Promise<unknown>) {
    setBusy(key);
    setFailed(false);
    try {
      await work();
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={!!integrationID} onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("integrations.drive.title")}</DialogTitle>
          <DialogDescription>{t("integrations.drive.lede")}</DialogDescription>
        </DialogHeader>

        <div className="mt-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
              <Folder className="size-4 shrink-0 text-accent" aria-hidden />
              {t("integrations.drive.folder")}
              <b className="truncate text-foreground">{folder ?? "…"}</b>
            </span>
            <input
              ref={picker}
              type="file"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file && integrationID) void run("upload", () => integrationsApi.driveUpload(integrationID, file).then(load));
              }}
            />
            <Button type="button" loading={busy === "upload"} leadingIcon={<Upload />} onClick={() => picker.current?.click()}>
              {t("integrations.drive.upload")}
            </Button>
          </div>

          {failed && <Alert variant="danger">{t("integrations.drive.failed")}</Alert>}

          <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {files === null ? (
              <li className="p-4 text-sm text-muted">…</li>
            ) : files.length === 0 ? (
              <li className="p-4 text-sm text-muted">{t("integrations.drive.empty")}</li>
            ) : (
              files.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                  <FileText className="size-5 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block truncate text-sm font-semibold text-foreground">{f.name}</span>
                    <span className="block text-xs text-muted">
                      {new Date(f.modified_at).toLocaleString()} {size(f.size) && `· ${size(f.size)}`}
                    </span>
                  </span>
                  {f.url && (
                    <Button asChild variant="outline" leadingIcon={<ExternalLink />}>
                      <a href={f.url} target="_blank" rel="noreferrer">
                        {t("integrations.drive.open")}
                      </a>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"

                    loading={busy === f.id}
                    leadingIcon={<Download />}
                    onClick={() => void run(f.id, async () => saveBlob(await integrationsApi.driveFile(integrationID!, f.id), f.name))}
                  >
                    {t("integrations.drive.download")}
                  </Button>
                </li>
              ))
            )}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
