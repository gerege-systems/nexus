"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";
import {
  BarChart3,
  Check,
  Download,
  ListChecks,
  Megaphone,
  Palette,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserRound,
  Zap,
} from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api, type WorkSkill } from "@/shell/api";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { Failure, Switch, WorkScreen, ui } from "./screen";

type Tab = "market" | "builtin" | "installed";
const CATEGORIES = ["content", "visual", "data", "research", "productivity", "marketing"] as const;
const ICONS: Record<string, React.ReactNode> = {
  content: <PenLine />,
  visual: <Palette />,
  data: <BarChart3 />,
  research: <Search />,
  productivity: <ListChecks />,
  marketing: <Megaphone />,
  nexus: <Zap />,
};

/**
 * «Ур чадвар» (/work/skills, backend person/skills.go): what the assistant can
 * be taught. The market to install from, Nexus's built-ins, and what is
 * installed — the market's and the person's own. The assistant sees the ones
 * that are on and loads one when a task calls for it.
 */
export function WorkSkills() {
  const { t, locale } = useI18n();
  const id = useId();
  const [skills, setSkills] = useState<WorkSkill[] | null>(null);
  const [tab, setTab] = useState<Tab>("market");
  const [category, setCategory] = useState("all");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", description: "", instructions: "" });
  const [failure, setFailure] = useState("");

  const read = () =>
    api
      .workSkills(locale)
      .then((r) => setSkills(r.items))
      .catch(() => setSkills([]));
  useEffect(() => {
    void read();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only when the language changes
  }, [locale]);

  const attempt = async (step: () => Promise<unknown>) => {
    setFailure("");
    try {
      await step();
      await read();
    } catch {
      setFailure(t("work.common.failed"));
    }
  };

  const all = skills || [];
  const installed = all.filter((k) => k.installed && k.kind !== "builtin");
  const list =
    tab === "builtin"
      ? all.filter((k) => k.kind === "builtin")
      : tab === "installed"
        ? installed
        : all.filter((k) => k.kind === "market" && (category === "all" || k.category === category)).sort((a, b) => b.installs - a.installs);

  const tabButton = (value: Tab, label: string) => (
    <button
      key={value}
      type="button"
      role="tab"
      aria-selected={tab === value}
      onClick={() => setTab(value)}
      className={cn(
        "border-0 bg-transparent p-0 text-xl font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
        tab === value ? "text-foreground" : "text-subtle hover:text-muted",
      )}
    >
      {label}
    </button>
  );

  return (
    <WorkScreen
      title={t("work.nav.skills")}
      lede={t("work.skills.lede")}
      action={
        <button type="button" className={ui.primary} onClick={() => setAdding((open) => !open)} aria-expanded={adding}>
          <Plus aria-hidden />
          {t("work.skills.new")}
        </button>
      }
    >
      <section className="flex items-center gap-6 overflow-hidden rounded-[14px] bg-success-soft px-6 py-7">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-lg font-semibold text-foreground">{t("work.skills.banner_title")}</h2>
          <p className="m-0 mt-1.5 text-[13px] text-muted">{t("work.skills.banner_text")}</p>
        </div>
        <Sparkles aria-hidden className="size-14 shrink-0 text-success max-sm:hidden" />
      </section>

      {adding && (
        <form
          className={ui.form}
          onSubmit={(event) => {
            event.preventDefault();
            void attempt(async () => {
              await api.addWorkSkill(draft);
              setAdding(false);
              setDraft({ name: "", description: "", instructions: "" });
              setTab("installed");
            });
          }}
        >
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{t("work.skills.name")}</FieldLabel>
            <Input
              id={`${id}-name`}
              required
              maxLength={100}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-when`}>{t("work.skills.description")}</FieldLabel>
            <Input
              id={`${id}-when`}
              maxLength={500}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder={t("work.skills.description_hint")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-how`}>{t("work.skills.instructions")}</FieldLabel>
            <Textarea
              id={`${id}-how`}
              required
              rows={5}
              maxLength={20000}
              value={draft.instructions}
              onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
              placeholder={t("work.skills.instructions_hint")}
            />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={ui.primary}>
              {t("work.common.save")}
            </button>
            <button type="button" className={ui.ghost} onClick={() => setAdding(false)}>
              {t("work.common.cancel")}
            </button>
          </div>
        </form>
      )}
      <Failure text={failure} />

      <div role="tablist" aria-label={t("work.nav.skills")} className="flex flex-wrap items-baseline gap-6">
        {tabButton("market", t("work.skills.market"))}
        {tabButton("builtin", t("work.skills.builtin"))}
        {tabButton("installed", `${t("work.skills.installed")} ${installed.length}`)}
      </div>

      {tab === "market" && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("work.skills.market")}>
          {["all", ...CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "inline-flex h-8 items-center rounded-[8px] px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                category === c ? "bg-background-muted font-semibold text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              {t(`work.skills.cat.${c}` as TranslationKey)}
            </button>
          ))}
        </div>
      )}
      {tab === "market" && <h2 className="m-0 -mb-2 text-[13px] font-normal text-subtle">{t("work.skills.official")}</h2>}

      {skills && !list.length && <p className="m-0 text-sm text-subtle">{t("work.skills.none")}</p>}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3 p-0">
        {list.map((k) => (
          <li key={k.id} className={`${ui.card} flex flex-col gap-3 p-4`}>
            <div className="flex items-center gap-3">
              <span aria-hidden className={ui.icon}>
                {k.kind === "mine" ? <UserRound /> : ICONS[k.category || "nexus"]}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{k.name}</span>
              {k.kind === "market" && !k.installed ? (
                <button
                  type="button"
                  className={ui.ghost}
                  aria-label={`${t("work.skills.install")}: ${k.name}`}
                  onClick={() => void attempt(() => api.installWorkSkill(k.id))}
                >
                  <Plus aria-hidden />
                </button>
              ) : tab === "market" ? (
                <Check aria-label={t("work.skills.installed")} className="size-4 text-success" />
              ) : (
                <Switch on={k.enabled} label={k.name} onChange={(enabled) => void attempt(() => api.updateWorkSkill(k.id, { enabled }))} />
              )}
            </div>
            <p className="m-0 line-clamp-2 text-[13px] leading-relaxed text-muted">{k.description || k.instructions}</p>
            <div className="mt-auto flex min-h-[34px] items-center gap-1.5 text-xs text-subtle">
              {k.kind === "mine" ? (
                t("work.skills.by_you")
              ) : (
                <>
                  <Download aria-hidden className="size-3.5" />
                  {t("work.skills.installs", { n: k.installs })}
                </>
              )}
              {tab === "installed" && (
                <button
                  type="button"
                  className={`${ui.ghost} ms-auto`}
                  aria-label={`${t("work.skills.remove")}: ${k.name}`}
                  onClick={() => void attempt(() => api.deleteWorkSkill(k.id))}
                >
                  <Trash2 aria-hidden />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </WorkScreen>
  );
}
