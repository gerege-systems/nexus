"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Zap } from "lucide-react";
import { api, type WorkSkill } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { Failure, Switch, WorkScreen, ui } from "./screen";

type Filter = "all" | "on" | "mine";

/** «Ур чадвар» (/work/skills, backend person/work_tools.go): Nexus's skills and the person's own. */
export function WorkSkills() {
  const { t } = useI18n();
  const [skills, setSkills] = useState<WorkSkill[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [failure, setFailure] = useState("");

  const read = () =>
    api
      .workSkills()
      .then((r) => setSkills(r.items))
      .catch(() => setSkills([]));
  useEffect(() => {
    void read();
  }, []);

  const attempt = async (step: () => Promise<unknown>) => {
    setFailure("");
    try {
      await step();
      await read();
    } catch {
      setFailure(t("work.common.failed"));
    }
  };

  const list = (skills || []).filter((k) => filter === "all" || (filter === "on" ? k.enabled : k.by === "person"));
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
      {adding && (
        <form
          className={ui.form}
          onSubmit={(event) => {
            event.preventDefault();
            void attempt(async () => {
              await api.addWorkSkill(name, instructions);
              setAdding(false);
              setName("");
              setInstructions("");
            });
          }}
        >
          <label htmlFor="skill-name" className={ui.label}>
            {t("work.skills.name")}
          </label>
          <input id="skill-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={ui.input} />
          <label htmlFor="skill-how" className={ui.label}>
            {t("work.skills.instructions")}
          </label>
          <textarea
            id="skill-how"
            required
            rows={4}
            maxLength={20000}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={t("work.skills.instructions_hint")}
            className={ui.textarea}
          />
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
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("work.nav.skills")}>
        {(["all", "on", "mine"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={ui.chip(filter === f)}>
            {t(`work.skills.filter_${f}`)}
          </button>
        ))}
      </div>
      {skills && !list.length && <p className="m-0 text-sm text-subtle">{t("work.skills.none")}</p>}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3 p-0">
        {list.map((k) => (
          <li key={k.id} className={`${ui.card} flex flex-col gap-2 p-4`}>
            <div className="flex items-center gap-2.5">
              <span aria-hidden className={`${ui.icon} size-8`}>
                <Zap />
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{k.name}</span>
              <Switch on={k.enabled} label={k.name} onChange={(enabled) => void attempt(() => api.updateWorkSkill(k.id, { enabled }))} />
            </div>
            <p className="m-0 line-clamp-3 text-[13px] leading-relaxed text-muted">{k.instructions}</p>
            <div className="mt-auto flex items-center gap-2 text-xs text-subtle">
              {k.by === "nexus" ? t("work.skills.by_nexus") : t("work.skills.by_you")} ·{" "}
              {k.enabled ? t("work.common.on") : t("work.common.off")}
              {k.by === "person" && (
                <button
                  type="button"
                  className={`${ui.ghost} ms-auto`}
                  aria-label={`${t("work.common.delete")}: ${k.name}`}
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
