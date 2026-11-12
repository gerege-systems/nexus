"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Миний аппууд»: the apps installed for this person, and the way to remove one. A person has no App
// Store (an organisation installs, /apps), so without this an app once installed for them — the
// sidebar's «Миний аппууд» — had no way out. A platform core app is not theirs to remove.

import { useState } from "react";
import { LayoutGrid, Trash2 } from "lucide-react";

import { Button, Card, Dialog, DialogContent, DialogHeader, DialogTitle } from "@gerege-systems/ui";
import { HomeCardHead } from "@/features/home/cards";
import { describeError } from "@/shared/api/error";
import { APP_MENU_CHANGED_EVENT } from "@/shared/api/client";
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { useSay } from "@/shared/landing-kit";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { api, type PersonApp } from "@/shell/api";
import { PersonAppIcon } from "./person-apps";

export function MyApps() {
  const say = useSay();
  const { t, locale } = useI18n();
  const apps = useResource(() => api.listPersonApps(), { initial: [] as PersonApp[] });
  const [removing, setRemoving] = useState<PersonApp | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const held = apps.data.filter((a) => a.installed && a.enabled);
  const nameOf = (a: PersonApp) => a.translations?.[locale]?.name || a.name;

  if (held.length === 0) return null;

  const remove = async (app: PersonApp) => {
    setBusy(true);
    setFailure("");
    try {
      await request(`/person/apps/${encodeURIComponent(app.slug)}`, { method: "DELETE" });
      window.dispatchEvent(new Event(APP_MENU_CHANGED_EVENT));
      setRemoving(null);
      await apps.reload();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="violet" icon={<LayoutGrid />} title={say("Миний аппууд", "My apps")} count={held.length} />
        <ul className="m-0 flex list-none flex-col p-0">
          {held.map((app) => (
            <li key={app.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
              <PersonAppIcon src={app.icon_url} className="size-9 rounded-[10px] [&>svg]:size-4" />
              <b className="min-w-0 flex-1 truncate text-sm text-foreground">{nameOf(app)}</b>
              {app.core ? null : (
                <Button size="sm" variant="ghost" leadingIcon={<Trash2 />} onClick={() => setRemoving(app)}>
                  {say("Устгах", "Remove")}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
          <DialogContent {...keepTypedInput()}>
            <DialogHeader>
              <DialogTitle>{say("Аппыг устгах уу?", "Remove the app?")}</DialogTitle>
            </DialogHeader>
            <p className="m-0 text-sm text-subtle">
              {say(
                `«${removing ? nameOf(removing) : ""}» таны цэснээс хасагдана.`,
                `«${removing ? nameOf(removing) : ""}» leaves your menu.`,
              )}
            </p>
            {failure ? <p className="m-0 text-sm text-danger">{failure}</p> : null}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRemoving(null)}>
                {say("Болих", "Cancel")}
              </Button>
              <Button variant="destructive" loading={busy} onClick={() => removing && void remove(removing)}>
                {say("Устгах", "Remove")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </section>
    </Card>
  );
}
