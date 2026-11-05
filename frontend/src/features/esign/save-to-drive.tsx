"use client";

import React, { useEffect, useState } from "react";
import { HardDrive, Link2 } from "lucide-react";
import { esign, type SignSession } from "@/features/esign/api";
import { useI18n } from "@/shared/i18n";

const tile =
  "flex w-full items-center gap-3.5 rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft disabled:pointer-events-none disabled:opacity-60";

/** One large action on the finished signature: an icon, a title and a line under it. */
export function ActionTile(props: {
  icon: React.ReactNode;
  title: string;
  hint: React.ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}) {
  const body = (
    <>
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent [&_svg]:size-5">
        {props.icon}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-foreground">{props.title}</span>
        <span className="mt-0.5 block text-xs text-muted">{props.hint}</span>
      </span>
    </>
  );
  return props.href ? (
    <a href={props.href} className={tile} {...(props.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
      {body}
    </a>
  ) : (
    <button type="button" className={tile} onClick={props.onClick} disabled={props.disabled}>
      {body}
    </button>
  );
}

/** Files a signed PDF in the person's connected Google Drive, or points at connecting one. */
export function SaveToDrive({ session }: { session: SignSession }) {
  const { t } = useI18n();
  const [drive, setDrive] = useState<{ id: string } | null | undefined>(undefined);
  const [saved, setSaved] = useState<{ busy?: boolean; url?: string; failed?: string }>({});

  useEffect(() => {
    esign.connectors().then(
      (list) => setDrive(list.find((c) => c.provider === "google_drive" && c.connected) ?? null),
      () => setDrive(null),
    );
  }, []);

  async function save() {
    if (!drive) return;
    setSaved({ busy: true });
    try {
      const blob = await esign.downloadSigned(session.session_id);
      const res = await esign.saveToConnector(drive.id, blob, session.filename.replace(/\.pdf$/i, "") + "-signed.pdf");
      setSaved({ url: res.url || "#" });
    } catch {
      // The server's sentence is English; the person gets ours.
      setSaved({ failed: t("esign.message.save_drive_failed") });
    }
  }

  if (drive === null)
    return (
      <ActionTile
        icon={<Link2 />}
        title={t("esign.action.connect_drive")}
        hint={t("esign.message.connect_drive_hint")}
        href="/account/settings/integrations"
      />
    );
  if (saved.url && saved.url !== "#")
    return <ActionTile icon={<HardDrive />} title={t("esign.action.saved_drive")} hint={t("esign.action.open_drive")} href={saved.url} />;
  return (
    <ActionTile
      icon={<HardDrive />}
      title={saved.url ? t("esign.action.saved_drive") : t("esign.action.save_drive")}
      hint={saved.failed ? <span className="text-danger-text">{saved.failed}</span> : t("esign.message.save_drive_hint")}
      onClick={() => void save()}
      disabled={drive === undefined || saved.busy || !!saved.url}
    />
  );
}
