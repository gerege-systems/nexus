"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Байгууллагад нэгдэх» (POST /me/join-requests): the organisation by its door
// QR, by an invitation code or link, or picked from the registered
// organisations (GET /me/directory/organisations) — then a word about who is
// asking. An open organisation lets them in at once; the rest decide
// (docs/REQUESTS.md).

import { useEffect, useState } from "react";
import { Building2, Check, QrCode, Search, Send } from "lucide-react";

import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { QrScan, canScanQr, joinSlug } from "./qr-scan";

type Organisation = { slug: string; name: string };

export function AskToJoinDialog({ onClose, onAsked }: { onClose: () => void; onAsked: () => void }) {
  const { t } = useI18n();
  const [slug, setSlug] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [joined, setJoined] = useState<{ id: string; name: string } | null>(null);
  const [asked, setAsked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Organisation[] | null>(null);

  // The registered organisations, narrowed as the name is typed.
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        api
          .searchOrganisations(query.trim())
          .then((answer) => live && setFound(answer.organisations ?? []))
          .catch(() => live && setFound([])),
      query ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailed("");
    try {
      const answer = await api.askToJoin(joinSlug(slug), message.trim());
      setMessage("");
      if (answer.joined) setJoined({ id: answer.workspace_id, name: answer.workspace_name });
      else setAsked(true);
      onAsked();
    } catch (err: unknown) {
      setFailed(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  const chosen = joinSlug(slug);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} showClose={false}>
        <form onSubmit={submit} className="flex flex-col gap-4 p-5">
          <div>
            <DialogTitle>{t("me.view.ask_title")}</DialogTitle>
            <DialogDescription>{t("me.join.sub")}</DialogDescription>
          </div>

          {joined ? (
            <Alert variant="success" live>
              <span className="flex flex-wrap items-center gap-3">
                <span className="flex-1">{t("me.message.joined", { name: joined.name })}</span>
                <Button size="sm" onClick={() => void api.switchTenant(joined.id).then(() => window.location.assign("/"))}>
                  {t("me.action.open_workspace")}
                </Button>
              </span>
            </Alert>
          ) : null}
          {asked ? (
            <Alert variant="success" live>
              {t("me.join.asked")}
            </Alert>
          ) : null}

          {/* The organisation's door QR. */}
          {scanning ? (
            <QrScan
              onCode={(text) => {
                setSlug(joinSlug(text));
                setScanning(false);
              }}
              onFail={() => {
                setScanning(false);
                setFailed(t("me.join.no_camera"));
              }}
            />
          ) : canScanQr() ? (
            <Button variant="outline" leadingIcon={<QrCode />} onClick={() => setScanning(true)} className="h-12">
              {t("me.join.scan")}
            </Button>
          ) : (
            <p className="m-0 flex items-start gap-2 rounded-xl bg-background-subtle px-3 py-2.5 text-xs text-muted">
              <QrCode className="mt-px size-4 shrink-0" aria-hidden />
              {t("me.join.scan_hint")}
            </p>
          )}

          <Input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={t("me.join.code_placeholder")}
            label={t("me.join.code")}
            className="font-mono"
          />

          {/* Or one of the registered organisations. */}
          <div className="flex flex-col gap-2">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-muted">
              <Search className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">{t("me.join.search")}</span>
              <input
                type="text"
                role="searchbox"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("me.join.search")}
                className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none"
              />
            </label>
            <ul className="m-0 max-h-52 list-none overflow-y-auto rounded-xl border border-line p-0">
              {found === null ? (
                <li className="px-3 py-2.5 text-sm text-muted">…</li>
              ) : found.length === 0 ? (
                <li className="px-3 py-2.5 text-sm text-muted">{t("me.message.no_providers")}</li>
              ) : (
                found.map((org) => {
                  const on = org.slug === chosen;
                  return (
                    <li key={org.slug} className="border-t border-line first:border-t-0">
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSlug(org.slug)}
                        className={cn(
                          "flex w-full items-center gap-3 px-3 py-2 text-start",
                          on ? "bg-accent-soft" : "hover:bg-background-subtle",
                        )}
                      >
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center rounded-lg bg-background-muted text-muted [&_svg]:size-4"
                        >
                          <Building2 />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className="truncate text-sm text-foreground">{org.name}</b>
                          <small className="truncate font-mono text-xs text-muted">{org.slug}</small>
                        </span>
                        {on ? <Check className="size-4 shrink-0 text-accent" aria-hidden /> : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <Input
            value={message}
            maxLength={500}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("me.field.message_placeholder")}
            label={t("me.field.message_placeholder")}
            hideLabel
          />
          {failed ? (
            <Alert variant="danger" live>
              {failed}
            </Alert>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t("base.action.close")}
            </Button>
            <Button type="submit" loading={busy} disabled={chosen === ""} leadingIcon={<Send />}>
              {t("me.action.ask")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
