"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харилцагч нэмэх» and the side's own label. One field, searched as it is typed: an organisation is found
// in the directory by name, address or register number; a person only by their exact register number (as
// e-ID vouched for it), @username or verified phone, and never shown by name — the request goes, or
// «nobody found» comes back (migrations 00200, 00213).

import { useEffect, useState } from "react";

import { Alert, Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input, Textarea } from "@gerege-systems/ui";
import { ApiError } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { partnersApi, type RequestBody } from "./api";

/** What a refused request means here: nobody by that handle, or a member of the organisation. */
export function partnerError(error: unknown, t: Parameters<typeof describeError>[1]): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return t("partners.error.not_found");
    if (error.status === 409) return t("partners.error.staff");
    if (error.status === 403) return t("partners.error.read_only");
  }
  return describeError(error, t);
}

// A person's register (two Cyrillic letters, eight digits), @username or phone: sent as a handle, never looked up.
const PERSON = /^(@\S+|\+?\d{8,}|[А-ЯЁӨҮа-яёөү]{2}\d{8})$/;

export function AddPartner({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: (status: string) => void }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [orgs, setOrgs] = useState<Array<{ slug: string; name: string }> | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const q = query.trim();
  const person = PERSON.test(q);
  const found = q.length < 2 ? null : orgs;

  // As it is typed: the organisations by name, address or register; a person's handle offers itself below.
  useEffect(() => {
    if (q.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      partnersApi.directory(q).then(
        (found) => live && setOrgs(found),
        (error) => live && setFailure(describeError(error, t)),
      );
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, t]);

  const send = async (body: RequestBody) => {
    setBusy(true);
    setFailure("");
    try {
      const r = await partnersApi.request({ ...body, note: note.trim() });
      setQuery("");
      setNote("");
      onSent(r.status);
    } catch (error) {
      setFailure(partnerError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("partners.action.add")}</DialogTitle>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        <Input
          label={t("partners.field.find")}
          helperText={t("partners.field.find_hint")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <ul className="m-0 flex max-h-[40dvh] list-none flex-col overflow-y-auto p-0">
          {/* A person is never shown by name: the request goes to whoever holds it, or says nobody does. */}
          {person ? (
            <li className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 truncate text-sm text-foreground">
                {t("partners.kind.personal")} · <b>{q}</b>
              </span>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void send({ handle: q })}>
                {t("partners.action.send")}
              </Button>
            </li>
          ) : null}
          {found?.map((o) => (
            <li key={o.slug} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 truncate text-sm text-foreground">{o.name}</span>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void send({ slug: o.slug })}>
                {t("partners.action.send")}
              </Button>
            </li>
          ))}
          {found?.length === 0 && !person ? <li className="py-2 text-sm text-muted">{t("messages.view.no_orgs")}</li> : null}
        </ul>
        <Textarea
          aria-label={t("partners.field.note")}
          placeholder={t("partners.field.note")}
          value={note}
          maxLength={500}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function LabelDialog({
  id,
  current,
  onClose,
  onSaved,
}: {
  id: string | null;
  current: string;
  onClose: () => void;
  onSaved: (label: string) => void;
}) {
  const { t } = useI18n();
  const [label, setLabel] = useState(current);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  return (
    <Dialog open={id !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("partners.field.label")}</DialogTitle>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!id) return;
            setBusy(true);
            try {
              await partnersApi.label(id, label.trim());
              onSaved(label.trim());
            } catch (error) {
              setFailure(partnerError(error, t));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Input
            label={t("partners.field.label")}
            helperText={t("partners.field.label_hint")}
            value={label}
            maxLength={60}
            onChange={(e) => setLabel(e.target.value)}
            autoFocus
          />
          <Button type="submit" loading={busy}>
            {t("partners.action.save")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
