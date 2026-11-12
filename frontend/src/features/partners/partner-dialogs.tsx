"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Түнш нэмэх» and the side's own label. An organisation is found in the
// directory by name; a person only by their exact @username or verified phone,
// so nobody can be looked up by name (migration 00200).

import { useState } from "react";

import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@gerege-systems/ui";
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

export function AddPartner({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: (status: string) => void }) {
  const { t } = useI18n();
  const [who, setWho] = useState<"organisation" | "personal">("organisation");
  const [query, setQuery] = useState("");
  const [orgs, setOrgs] = useState<Array<{ slug: string; name: string }> | null>(null);
  const [handle, setHandle] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const send = async (body: RequestBody) => {
    setBusy(true);
    setFailure("");
    try {
      const r = await partnersApi.request({ ...body, note: note.trim() });
      setQuery("");
      setOrgs(null);
      setHandle("");
      setNote("");
      onSent(r.status);
    } catch (error) {
      setFailure(partnerError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    try {
      setOrgs(await partnersApi.directory(query.trim()));
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("partners.action.add")}</DialogTitle>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        <Tabs value={who} onValueChange={(v) => setWho(v as typeof who)}>
          <TabsList variant="pills" aria-label={t("partners.field.who")}>
            <TabsTrigger value="organisation">{t("partners.kind.organisation")}</TabsTrigger>
            <TabsTrigger value="personal">{t("partners.kind.personal")}</TabsTrigger>
          </TabsList>
        </Tabs>
        <Textarea
          aria-label={t("partners.field.note")}
          placeholder={t("partners.field.note")}
          value={note}
          maxLength={500}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
        />
        {who === "organisation" ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <Input
              label={t("partners.kind.organisation")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("partners.field.organisation_hint")}
              autoFocus
            />
            <ul className="m-0 flex max-h-[40dvh] list-none flex-col overflow-y-auto p-0">
              {orgs?.length === 0 ? <li className="py-2 text-sm text-muted">{t("messages.view.no_orgs")}</li> : null}
              {orgs?.map((o) => (
                <li key={o.slug} className="flex items-center justify-between gap-3 py-1">
                  <span className="truncate text-sm text-foreground">{o.name}</span>
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => void send({ slug: o.slug })}>
                    {t("partners.action.send")}
                  </Button>
                </li>
              ))}
            </ul>
          </form>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (handle.trim()) void send({ handle: handle.trim() });
            }}
          >
            <Input
              label={t("partners.field.handle")}
              helperText={t("partners.field.handle_hint")}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@username"
              autoFocus
            />
            <Button type="submit" disabled={!handle.trim()} loading={busy}>
              {t("partners.action.send")}
            </Button>
          </form>
        )}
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
