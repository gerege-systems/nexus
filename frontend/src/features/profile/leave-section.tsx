"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import { Building2, Trash2, Undo2, LogOut } from "lucide-react";
import { Badge, Button, Card, ConfirmationDialog } from "@gerege-systems/ui";
import { HomeCardHead } from "@/features/home/cards";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { formatDay } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

type Founded = Awaited<ReturnType<typeof api.foundedOrganisations>>["organisations"][number];

/**
 * Deleting what is yours: the organisations this person founded, and their own
 * account. Both happen thirty days out (migration 00157) — an organisation can
 * be restored from here until then, an account by signing in again.
 */
export function LeaveSection() {
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<Founded[]>([]);
  const [deleting, setDeleting] = useState<Founded | "account" | null>(null);
  const [failed, setFailed] = useState("");

  const load = useCallback(() => {
    api.foundedOrganisations().then(
      (answer) => setOrgs(answer.organisations || []),
      () => setOrgs([]),
    );
  }, []);
  useEffect(load, [load]);

  const restore = async (org: Founded) => {
    setFailed("");
    try {
      await api.restoreFoundedOrganisation(org.id);
      load();
    } catch (error) {
      setFailed(describeError(error, t));
    }
  };

  const confirm = async () => {
    if (deleting === "account") {
      await api.deleteMyAccount();
      // Every session ended with the request, this one included.
      window.location.assign("/");
      return;
    }
    if (deleting) await api.deleteFoundedOrganisation(deleting.id);
    setDeleting(null);
    load();
  };

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="red" icon={<LogOut />} title={t("me.view.leave_title")} />
        {/* On a phone each button takes the card's width, under the line it acts on. */}
        <div className="space-y-4 p-4">
          {orgs.length > 0 && (
            <ul className="space-y-2 max-sm:space-y-3">
              {orgs.map((org) => (
                <li key={org.id} className="flex flex-wrap items-center gap-3 max-sm:gap-2">
                  <Building2 className="size-4 text-foreground-subtle" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{org.name}</span>
                  {org.deletion_scheduled_at ? (
                    <>
                      <Badge tone="danger" variant="outline">
                        {t("me.message.deletion_on", { date: formatDay(org.deletion_scheduled_at) })}
                      </Badge>
                      {org.restorable && (
                        <Button
                          size="sm"
                          variant="outline"
                          leadingIcon={<Undo2 />}
                          onClick={() => void restore(org)}
                          className="max-sm:w-full"
                        >
                          {t("me.action.restore_organisation")}
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button size="sm" variant="outline" leadingIcon={<Trash2 />} onClick={() => setDeleting(org)} className="max-sm:w-full">
                      {t("me.action.delete_organisation")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-[14rem] flex-1 text-sm text-muted max-sm:min-w-0 max-sm:basis-full">
              {t("me.message.delete_account_note")}
            </p>
            <Button
              size="sm"
              variant="destructive"
              leadingIcon={<Trash2 />}
              onClick={() => setDeleting("account")}
              className="max-sm:w-full"
            >
              {t("me.action.delete_account")}
            </Button>
          </div>
          {failed && (
            <p role="alert" className="text-xs text-danger-text">
              {failed}
            </p>
          )}
        </div>
        {deleting && (
          <ConfirmationDialog
            open
            title={deleting === "account" ? t("me.action.delete_account") : `${t("me.action.delete_organisation")}: ${deleting.name}`}
            description={t(deleting === "account" ? "me.message.delete_account_confirm" : "me.message.delete_organisation_confirm")}
            confirmLabel={t("base.action.delete")}
            cancelLabel={t("base.action.cancel")}
            confirmVariant="destructive"
            onOpenChange={(open) => !open && setDeleting(null)}
            onConfirm={confirm}
            formatError={(error) => describeError(error, t)}
          />
        )}
      </section>
    </Card>
  );
}
