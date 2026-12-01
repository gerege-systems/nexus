"use client";

/**
 * The assistant, as every organisation on the deployment meets it.
 *
 * The prompts here are the ones the copilot carries into a conversation when an
 * organisation has written none of its own, and the knowledge is the corpus it
 * may answer from anywhere. Both used to be edited one organisation at a time,
 * which meant a tenant administrator editing what every other tenant would be
 * answered with; they are the deployment's, so they are edited here, with a
 * reason, in the audit trail.
 */

import React, { useCallback, useEffect, useId, useState } from "react";
import { BookOpen, BrainCircuit, MessageSquareText, Plus, Save, Trash2 } from "lucide-react";

import { useAction } from "@/portals/admin/console/action";
import ItemCard from "@/portals/admin/console/item-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cp, type Knowledge, type Prompt } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

export default function Assistant() {
  const { t } = useI18n();
  const id = useId();
  const action = useAction();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [knowledge, setKnowledge] = useState<Knowledge[]>([]);
  const [draft, setDraft] = useState({ title: "", content: "", source_url: "" });
  const [failure, setFailure] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [prompted, corpus] = await Promise.all([cp.prompts(), cp.knowledge()]);
      setPrompts(prompted.prompts);
      setKnowledge(corpus.knowledge);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <BrainCircuit className="w-6 h-6 text-accent" />
          {t("cp.section.assistant")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("cp.hint.assistant")}</p>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      {!loaded && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
          <Spinner size="sm" decorative />
          {t("base.message.loading")}
        </p>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">{t("ai.view.system_prompt")}</h2>
          <p className="mt-1 text-sm text-muted">{t("cp.hint.prompts")}</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {prompts.map((prompt) => (
            <PromptEditor
              key={prompt.key}
              prompt={prompt}
              onSave={(content, active) =>
                action.run({
                  title: t("base.action.save"),
                  detail: promptLabel(prompt.key, t),
                  perform: () => cp.savePrompt(prompt.key, content, active),
                  onDone: load,
                })
              }
            />
          ))}
        </div>
        {loaded && prompts.length === 0 && <p className="text-sm text-muted">{t("cp.message.no_activity")}</p>}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {t("ai.view.knowledge")}
            {knowledge.length > 0 && <span className="ms-2 text-sm font-normal text-muted">{knowledge.length}</span>}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("cp.hint.knowledge")}</p>
        </div>

        <Card padding="none" className="p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={`${id}-title`} className="sr-only">
                {t("ai.field.knowledge_title")}
              </FieldLabel>
              <Input
                id={`${id}-title`}
                placeholder={t("ai.field.knowledge_title")}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-url`} className="sr-only">
                {t("ai.field.source_url")}
              </FieldLabel>
              <Input
                id={`${id}-url`}
                type="url"
                placeholder={t("ai.field.source_url")}
                value={draft.source_url}
                onChange={(event) => setDraft({ ...draft, source_url: event.target.value })}
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor={`${id}-content`} className="sr-only">
              {t("ai.field.knowledge_content")}
            </FieldLabel>
            <Textarea
              id={`${id}-content`}
              placeholder={t("ai.field.knowledge_content")}
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              rows={4}
            />
          </Field>
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!draft.title.trim() || !draft.content.trim()}
              onClick={() =>
                action.run({
                  title: t("ai.action.add_knowledge"),
                  detail: draft.title,
                  perform: () => cp.addKnowledge(draft),
                  onDone: async () => {
                    setDraft({ title: "", content: "", source_url: "" });
                    await load();
                  },
                })
              }
              leadingIcon={<Plus />}
            >
              {t("ai.action.add_knowledge")}
            </Button>
          </div>
        </Card>

        <div className="grid gap-3 lg:grid-cols-2">
          {knowledge.map((entry) => (
            <ItemCard
              key={entry.id}
              icon={<BookOpen />}
              title={entry.title}
              description={entry.content}
              meta={
                <>
                  <span>{formatMoment(entry.updated_at)}</span>
                  {entry.source_url && (
                    <a href={entry.source_url} target="_blank" rel="noreferrer" className="truncate text-info hover:underline">
                      {entry.source_url}
                    </a>
                  )}
                </>
              }
              actions={
                <IconButton
                  variant="outline"
                  size="sm"
                  aria-label={t("base.action.delete")}
                  onClick={() =>
                    action.run({
                      title: t("base.action.delete"),
                      detail: entry.title,
                      danger: true,
                      perform: () => cp.removeKnowledge(entry.id),
                      onDone: load,
                    })
                  }
                  icon={<Trash2 />}
                />
              }
            />
          ))}
        </div>
        {loaded && knowledge.length === 0 && <p className="text-sm text-muted">{t("cp.message.no_knowledge")}</p>}
      </section>

      {action.dialog}
    </div>
  );
}

/** A prompt's name in words; a key with no words yet shows as itself. */
function promptLabel(key: string, t: (key: string) => string) {
  const label = t(`cp.prompt.${key}`);
  return label === `cp.prompt.${key}` ? key : label;
}

/**
 * One prompt, with its own draft.
 *
 * The draft is local so that an operator editing the instructions does not lose
 * them when the list reloads after somebody else's save.
 */
function PromptEditor({ prompt, onSave }: { prompt: Prompt; onSave: (content: string, active: boolean) => void }) {
  const { t } = useI18n();
  const [content, setContent] = useState(prompt.content);
  const [active, setActive] = useState(prompt.active);

  useEffect(() => {
    setContent(prompt.content);
    setActive(prompt.active);
  }, [prompt.content, prompt.active]);

  const label = promptLabel(prompt.key, t);
  const hint = t(`cp.prompt.${prompt.key}_hint`);
  const changed = content !== prompt.content || active !== prompt.active;

  return (
    <Card padding="none" className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-muted">
          <MessageSquareText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <FieldLabel htmlFor={`prompt-${prompt.key}`}>{label}</FieldLabel>
          {hint !== `cp.prompt.${prompt.key}_hint` && <p className="mt-1 text-sm text-muted">{hint}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-subtle">
            {/* Switched off, the assistant answers with the built-in default instead. */}
            <Badge tone={prompt.active ? "success" : "neutral"}>{t(prompt.active ? "cp.state.active" : "cp.state.prompt_default")}</Badge>
            <span>{prompt.updated_at ? formatMoment(prompt.updated_at) : t("cp.state.never")}</span>
            {label !== prompt.key && <span className="font-mono">{prompt.key}</span>}
          </div>
        </div>
      </div>
      <Textarea
        id={`prompt-${prompt.key}`}
        rows={5}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        className="[&_textarea]:font-mono [&_textarea]:text-sm"
      />
      <div className="flex items-center justify-between gap-3">
        <Checkbox
          id={`prompt-${prompt.key}-active`}
          label={t("cp.field.prompt_active")}
          checked={active}
          onCheckedChange={(checked) => setActive(checked === true)}
        />
        <Button size="sm" disabled={!content.trim() || !changed} onClick={() => onSave(content, active)} leadingIcon={<Save />}>
          {t("base.action.save")}
        </Button>
      </div>
    </Card>
  );
}
