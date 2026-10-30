"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, EmptyState, IconButton, Input, Skeleton, toast } from "@gerege-systems/ui";
import { UserMinus, UserPlus, Users } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatDay } from "@/shared/datetime";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type TestUser } from "@/features/miniapp/api/miniapp-console";
import { appear } from "@/shared/motion";
import { IconChip, MiniappState, appearing } from "../parts";
import { ConfirmSheet } from "../sheets";
import { describeMiniappError, issuesByField, issuesOf } from "../form";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOTE_MAX = 120;

/**
 * People besides the registering member who may open the app while it is a
 * draft or in review. They are this organisation's own active members, added
 * by e-mail — the module looks the address up among the members and nowhere
 * else, because "is there an account with this address" is not a question a
 * developer console may answer about strangers.
 */
export function TestUsersTab({ app, manage }: { app: DevApp; manage: boolean }) {
  const { t } = useI18n();
  const [items, setItems] = useState<TestUser[] | null>(null);
  const [limit, setLimit] = useState(50);
  const [error, setError] = useState<unknown>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [fieldError, setFieldError] = useState<{ email?: string; note?: string }>({});
  const [formError, setFormError] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TestUser | null>(null);
  const suspended = app.review_status === "suspended";

  const load = useCallback(async () => {
    try {
      const answer = await miniappConsoleApi.testUsers(app.id);
      setItems(answer.items || []);
      if (answer.limit) setLimit(answer.limit);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, [app.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL_RE.test(address)) {
      setFieldError({ email: t("miniapp.error.email") });
      return;
    }
    setAdding(true);
    setFieldError({});
    setFormError("");
    try {
      const added = await miniappConsoleApi.addTestUser(app.id, { email: address, note: note.trim() || undefined });
      setItems((current) => [added, ...(current || []).filter((u) => u.user_id !== added.user_id)]);
      setEmail("");
      setNote("");
      toast({ variant: "success", title: t("miniapp.testers.added", { name: added.name || added.email || address }) });
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      if (byField.note || byField.email) setFieldError({ note: byField.note, email: byField.email });
      else setFormError(describeMiniappError(err, t));
    } finally {
      setAdding(false);
    }
  }

  async function remove() {
    if (!removing) return;
    await miniappConsoleApi.removeTestUser(app.id, removing.user_id);
    setItems((current) => (current || []).filter((u) => u.user_id !== removing.user_id));
  }

  if (error && !items) return <MiniappState error={error} onRetry={() => void load()} feature />;
  const full = (items?.length ?? 0) >= limit;

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex items-start gap-3">
          <IconChip tone="accent">
            <Users />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.testers.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.testers.subtitle")}</p>
          </div>
          <span className="shrink-0 tabular text-xs text-muted">{t("miniapp.testers.count", { count: items?.length ?? 0, limit })}</span>
        </div>
        {suspended ? <Alert variant="warning">{t("miniapp.testers.suspended")}</Alert> : null}
        {manage && !suspended ? (
          <form className="grid gap-3 sm:grid-cols-[2fr_2fr_auto] sm:items-start" onSubmit={(event) => void add(event)} noValidate>
            <Input
              label={t("miniapp.testers.email")}
              type="email"
              autoComplete="off"
              placeholder="member@example.mn"
              value={email}
              error={fieldError.email}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldError({});
              }}
            />
            <Input
              label={t("miniapp.testers.note")}
              maxLength={NOTE_MAX}
              value={note}
              error={fieldError.note}
              onChange={(event) => setNote(event.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              className="sm:mt-6"
              leadingIcon={<UserPlus aria-hidden />}
              loading={adding}
              disabled={!email.trim() || full}
            >
              {t("miniapp.testers.add")}
            </Button>
          </form>
        ) : null}
        {full ? <p className="text-xs text-warning">{t("miniapp.testers.full", { limit })}</p> : null}
        {formError ? (
          <Alert variant="danger" live>
            {formError}
          </Alert>
        ) : null}
        <p className="text-xs text-muted">{t("miniapp.testers.hint")}</p>
      </Card>

      <Card padding="none" {...appearing(1)}>
        {!items ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState className="py-12" icon={<Users />} title={t("miniapp.testers.empty")} description={t("miniapp.testers.empty_body")} />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((user, i) => {
              const anim = appear(i);
              return (
                <li key={user.user_id} className={`flex items-center gap-3 px-4 py-3 ${anim.className}`} style={anim.style}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{user.name || user.email || user.user_id}</p>
                    <p className="truncate text-xs text-muted">
                      {user.email && user.name ? `${user.email} · ` : ""}
                      {t("miniapp.testers.since", { date: formatDay(user.created_at) })}
                      {user.note ? ` · ${user.note}` : ""}
                    </p>
                  </div>
                  {manage ? (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      aria-label={t("miniapp.testers.remove_for", { name: user.name || user.email || user.user_id })}
                      icon={<UserMinus aria-hidden />}
                      onClick={() => setRemoving(user)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ConfirmSheet
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("miniapp.testers.remove_title")}
        description={removing ? removing.name || removing.email || removing.user_id : undefined}
        confirmLabel={t("miniapp.testers.remove")}
        destructive
        onConfirm={remove}
      >
        <p className="text-sm text-muted">{t("miniapp.testers.remove_body")}</p>
      </ConfirmSheet>
    </div>
  );
}
