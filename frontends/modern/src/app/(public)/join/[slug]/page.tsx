"use client";

/**
 * /join/<slug> — an organisation's door, the page its QR opens. Public: it says whose door this is and what it asks before anybody signs in.
 * Asking needs a person, so the button is «continue with e-ID», which comes
 * back here (`next`) — on a private platform offered only to people who already have an account (join-sign-in.tsx);
 * then the organisation's form (migration 00153), filled in from the profile where a question names a detail,
 * and the join request carries the answers to the administrators' queue.
 */

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DoorOpen, Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/shell/api";
import type { JoinDoor, JoinField } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useProfilePrefill } from "@/shared/profile-prefill";
import { JoinSignIn } from "@/portals/org/organisation/join-sign-in";
const INPUT_TYPE: Partial<Record<JoinField["type"], string>> = { phone: "tel", email: "email", date: "date", number: "number" };

export default function JoinPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { slug } = useParams<{ slug: string }>();
  const [door, setDoor] = useState<JoinDoor | null | undefined>(undefined);
  const [me, setMe] = useState<{ name: string; email: string } | null | undefined>(undefined);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ joined: boolean; workspace_id: string } | null>(null);
  useProfilePrefill(door?.fields, !!me, setAnswers);

  useEffect(() => {
    api
      .getJoinDoor(slug)
      .then(setDoor)
      .catch(() => setDoor(null));
    api
      .getMe()
      .then((m) => setMe({ name: m.name, email: m.email }))
      .catch(() => setMe(null));
  }, [slug]);

  async function send(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.askToJoin(slug, message.trim(), answers);
      setDone({ joined: r.joined, workspace_id: r.workspace_id });
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setBusy(false);
    }
  }

  async function openWorkspace() {
    if (!done) return;
    try {
      await api.switchTenant(done.workspace_id);
    } catch {
      /* the shell's switcher still has it */
    }
    router.push("/");
  }

  return (
    <main className="min-h-dvh bg-surface-2 px-4 py-10">
      <div className="mx-auto w-full max-w-xl space-y-6">
        {door === undefined || me === undefined ? (
          <div className="flex justify-center py-20">
            <Spinner decorative />
          </div>
        ) : door === null ? (
          <Alert variant="danger">{t("join.message.not_found")}</Alert>
        ) : (
          <Card padding="none" className="space-y-6 p-6">
            <header className="space-y-1">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
                <DoorOpen className="h-4 w-4" />
                {t("join.view.eyebrow")}
              </p>
              <h1 className="text-2xl font-semibold text-foreground">{door.name}</h1>
            </header>

            {!door.accepting ? (
              <Alert variant="warning">{t("join.message.closed")}</Alert>
            ) : done ? (
              <div className="space-y-4">
                <Alert variant="success">{t(done.joined ? "join.message.joined" : "join.message.asked", { name: door.name })}</Alert>
                {done.joined && <Button onClick={() => void openWorkspace()}>{t("join.action.open_workspace")}</Button>}
              </div>
            ) : me === null ? (
              <JoinSignIn slug={slug} />
            ) : (
              <form onSubmit={send} className="space-y-4">
                <div className="rounded-lg border border-line p-3 text-sm">
                  <p className="text-xs text-muted">{t("join.view.you")}</p>
                  <p className="font-medium text-foreground">{me.name}</p>
                </div>
                {door.fields.map((f) =>
                  f.type === "select" ? (
                    <div key={f.key} className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {f.label}
                        {f.required ? " *" : ""}
                      </span>
                      <Select value={answers[f.key] || ""} onValueChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))}>
                        <SelectTrigger aria-label={f.label} />
                        <SelectContent>
                          {(f.options || []).map((o) => (
                            <SelectItem key={o} value={o}>
                              {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : f.type === "textarea" ? (
                    <Textarea
                      key={f.key}
                      label={`${f.label}${f.required ? " *" : ""}`}
                      required={f.required}
                      rows={4}
                      maxLength={1000}
                      value={answers[f.key] || ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [f.key]: e.target.value }))}
                    />
                  ) : (
                    <Input
                      key={f.key}
                      label={`${f.label}${f.required ? " *" : ""}`}
                      required={f.required}
                      type={INPUT_TYPE[f.type] || "text"}
                      maxLength={1000}
                      value={answers[f.key] || ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [f.key]: e.target.value }))}
                    />
                  ),
                )}
                <Textarea
                  label={t("join.field.message")}
                  rows={3}
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                {error && <Alert variant="danger">{error}</Alert>}
                <Button type="submit" size="lg" loading={busy} leadingIcon={<Send />}>
                  {t("join.action.send")}
                </Button>
              </form>
            )}
          </Card>
        )}
      </div>
    </main>
  );
}
