"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Starting a conversation. First the workspace's partners (features/partners), in
// either workspace. Then, at home: find an organisation and write to it; in an
// organisation: pick colleagues, and name the group when there is more than one.

import { useEffect, useState } from "react";

import { Alert, Button, Checkbox, Dialog, DialogContent, DialogHeader, DialogTitle, Input, Spinner } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { messagesApi, type ActivePartner, type Conversation, type Member, type OpenBody } from "./api";

interface Props {
  open: boolean;
  home: boolean;
  onClose: () => void;
  onOpened: (c: Conversation) => void;
}

export function NewConversation({ open, home, onClose, onOpened }: Props) {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [orgs, setOrgs] = useState<Array<{ slug: string; name: string }> | null>(null);
  const [people, setPeople] = useState<Member[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [partners, setPartners] = useState<ActivePartner[]>([]);

  // Quietly: a workspace that may not read its partners simply has none to offer here.
  useEffect(() => {
    if (!open) return;
    messagesApi.partners().then(setPartners, () => setPartners([]));
  }, [open]);

  useEffect(() => {
    if (!open || home) return;
    messagesApi.colleagues().then(setPeople, (error) => setFailure(describeError(error, t)));
  }, [open, home, t]);

  const start = async (body: OpenBody) => {
    setBusy(true);
    setFailure("");
    try {
      onOpened(await messagesApi.open(body));
      setQuery("");
      setOrgs(null);
      setPicked([]);
      setTitle("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    try {
      setOrgs((await api.searchOrganisations(query.trim())).organisations ?? []);
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t(home ? "messages.view.write_org" : "messages.view.new_staff")}</DialogTitle>
        </DialogHeader>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        {partners.length ? (
          <section className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">{t("messages.view.partners")}</span>
            <ul className="m-0 flex max-h-[30dvh] list-none flex-col overflow-y-auto p-0">
              {partners.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={busy}
                    className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm text-foreground hover:bg-surface-hover"
                    onClick={() => void start({ kind: "partner", partnership_id: p.id })}
                  >
                    <span className="truncate">{p.name}</span>
                    <span className="flex-none text-xs text-subtle">
                      {t(p.kind === "personal" ? "partners.kind.personal" : "partners.kind.organisation")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <span className="flex items-center gap-3 text-xs text-subtle">
              <span className="h-px flex-1 bg-line" />
              {t("messages.view.or")}
              <span className="h-px flex-1 bg-line" />
            </span>
          </section>
        ) : null}
        {home ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <Input
              label={t("messages.field.organisation")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("messages.field.organisation_hint")}
              autoFocus
            />
            <ul className="m-0 flex max-h-[50dvh] list-none flex-col overflow-y-auto p-0">
              {orgs?.length === 0 ? <li className="py-2 text-sm text-muted">{t("messages.view.no_orgs")}</li> : null}
              {orgs?.map((o) => (
                <li key={o.slug}>
                  <button
                    type="button"
                    disabled={busy}
                    className="w-full rounded-md px-2 py-2 text-left text-sm text-foreground hover:bg-surface-hover"
                    onClick={() => void start({ kind: "org", slug: o.slug })}
                  >
                    {o.name}
                  </button>
                </li>
              ))}
            </ul>
          </form>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (picked.length) void start({ kind: "staff", member_ids: picked, title: picked.length > 1 ? title.trim() : "" });
            }}
          >
            <span className="text-sm font-medium text-foreground">{t("messages.field.colleagues")}</span>
            {people === null && !failure ? <Spinner /> : null}
            <ul className="m-0 flex max-h-[40dvh] list-none flex-col gap-2 overflow-y-auto p-0">
              {people?.map((p) => (
                <li key={p.id}>
                  <Checkbox
                    label={p.name}
                    checked={picked.includes(p.id)}
                    onCheckedChange={(on) => setPicked((now) => (on ? [...now, p.id] : now.filter((x) => x !== p.id)))}
                  />
                </li>
              ))}
            </ul>
            {picked.length > 1 ? (
              <Input label={t("messages.field.group_name")} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            ) : null}
            <Button type="submit" disabled={!picked.length} loading={busy}>
              {t("messages.action.start")}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
