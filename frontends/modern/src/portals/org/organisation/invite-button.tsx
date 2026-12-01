"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { useOrgPath } from "@/shell/access";

/**
 * «Ажилтан урих» on the members page: inviting is sharing the organisation's door,
 * its join link (/join/<slug>, join-door.tsx) — copied here, or as a QR on
 * «Элсэх QR ба маягт» (/org/settings/join). There is no adding somebody directly.
 */
export function InviteButton() {
  const { t } = useI18n();
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const orgPath = useOrgPath();
  useEffect(() => {
    api
      .getOrganisation()
      .then((org) => setLink(`${window.location.origin}/join/${org.slug}`))
      .catch(() => undefined);
  }, []);
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => undefined,
    );

  return (
    <Popover onOpenChange={() => setCopied(false)}>
      <PopoverTrigger asChild>
        <Button className="rounded-full" leadingIcon={<UserPlus className="size-4" />} disabled={!link}>
          {t("web.members.invite")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-[360px] max-w-[calc(100vw-32px)] flex-col gap-3 rounded-[18px] p-4">
        <b className="text-sm text-foreground">{t("web.phone.members.invite_link")}</b>
        <p className="m-0 text-xs leading-normal text-subtle">{t("web.members.invite_hint")}</p>
        <code className="rounded-lg bg-background-muted px-3 py-2 font-mono text-xs break-all text-foreground">{link}</code>
        <div className="flex gap-2">
          <Button size="sm" className="flex-1" onClick={() => void copy()}>
            {copied ? t("join.message.copied") : t("join.action.copy_link")}
          </Button>
          <Button size="sm" variant="outline" className="flex-1" asChild>
            <Link href={orgPath("/org/settings/join")}>
              <QrCode className="size-4" /> {t("join.view.door_title")}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
