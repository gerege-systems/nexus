"use client";

/**
 * What only the SSO-client screens share: the copy button and the side
 * panel's confirm step.
 *
 * Not a route: only page.tsx and route.ts are routable in the app router.
 */

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Notice, SideAction } from "@/features/dev/dev-kit";
import { useI18n } from "@/shared/i18n";

/** useCopy tracks which value was last copied, so one button can show a tick. */
export function useCopy() {
  const [copied, setCopied] = useState("");
  return {
    copied,
    copy(value: string, id: string) {
      void navigator.clipboard.writeText(value);
      setCopied(id);
      setTimeout(() => setCopied(""), 2000);
    },
  };
}

export function CopyButton({
  value,
  id,
  copied,
  onCopy,
}: {
  value: string;
  id: string;
  copied: string;
  onCopy: (value: string, id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <IconButton
      size="sm"
      variant="ghost"
      className="shrink-0 -m-1"
      onClick={() => onCopy(value, id)}
      aria-label={t("base.action.copy")}
      icon={copied === id ? <Check className="text-success" /> : <Copy />}
    />
  );
}

/** A destructive step asked about in the side panel: the warning, then confirm or cancel. */
export function SideConfirm({
  text,
  label,
  onConfirm,
  onCancel,
}: {
  text: ReactNode;
  label: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="mt-3">
      <Notice tone="warning">{text}</Notice>
      <SideAction tone="danger" onClick={onConfirm}>
        {label}
      </SideAction>
      <SideAction onClick={onCancel}>{t("base.action.cancel")}</SideAction>
    </div>
  );
}
