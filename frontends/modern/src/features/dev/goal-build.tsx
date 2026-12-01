"use client";

/**
 * Goal 1 «Nexus дээр апп бүтээх» (was /dev/start's way in and /dev/build): an app in its own repo, written against
 * pkg/nexus, reaching a platform as a distribution's local app, through the App Store, as a package or a mini app. The
 * segment picks the kind; the code is that kind's repo; beside it, how its menu reads. Steps: Өөрийн repo · Модуль ·
 * Manifest ба цэс · Платформд хүргэх — a guide's, so ticked in this browser (console-data).
 */
import { useState } from "react";
import { ChevronRight, FileText, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { BUILD_STEPS, mainSite, useDev } from "@/features/dev/console-data";
import { buildCode, type Kind } from "@/features/dev/goal-build-code";
import { Body, Card, CodeCard, KV, Mid, MidHead, Segs, ToolRow, eyebrow } from "@/features/dev/console-kit";
import { StepPanel, useSignInStep, type Step } from "@/features/dev/step-panel";

const KINDS: Kind[] = ["store", "local", "package", "mini"];

export default function GoalBuild() {
  const { t } = useI18n();
  const d = useDev();
  const signIn = useSignInStep("/dev/build");
  const [kind, setKind] = useState<Kind>("store");
  const site = mainSite();
  const tick = (id: string) => d.setBuilt([...new Set([...d.built, id])]);

  const step = (id: string, extra: Partial<Step> = {}): Step => ({
    id,
    name: t(`devc.build.${id}.name`),
    what: t(`devc.build.${id}.what`),
    done: d.built.includes(id),
    title: t(`devc.build.${id}.title`),
    text: t(`devc.build.${id}.text`),
    act: { label: t(`devc.build.${id}.act`), note: t("devc.build.note"), run: () => tick(id) },
    ...extra,
  });
  const steps: Step[] = [
    ...signIn,
    step("rule"),
    step("module"),
    step("manifest"),
    step("publish", {
      what: t(`devc.build.kind.${kind}`),
      text: t(`devc.build.publish.${kind}`),
      act:
        kind === "store"
          ? {
              label: t("devc.build.publish.studio"),
              note: t("devc.build.publish.studio_note"),
              run: () => {
                window.open(`${site}/apps/appstore/publisher`, "_blank", "noopener");
                tick("publish");
              },
            }
          : { label: t("devc.build.publish.act"), note: t("devc.build.note"), run: () => tick("publish") },
    }),
  ];
  const done = BUILD_STEPS.map((s) => d.built.includes(s));
  const at = !done.slice(0, 3).every(Boolean) ? 1 : !done[3] ? 2 : 3;
  const facts = (["where", "update", "review"] as const).map(
    (k) => [t(`devc.build.fact.${k}`), t(`devc.build.${kind}.${k}`)] as [string, string],
  );

  return (
    <>
      <Mid>
        <MidHead title={t("devc.goal.build")} sub={t("devc.build.sub")} at={at} />
        <ToolRow tryIt={{ label: t("devc.build.try"), run: () => void window.open(`${site}/apps`, "_blank", "noopener") }}>
          <Segs label={t("devc.build.kind")} value={kind} onChange={setKind} options={KINDS.map((k) => [k, t(`devc.build.kind.${k}`)])} />
        </ToolRow>
        <Body
          code={buildCode(kind, site).map((c) => (
            <CodeCard key={c.title} title={c.title} code={c.code} />
          ))}
          result={
            <>
              <Card title={kind === "mini" ? t("devc.build.seen_mini") : t("devc.build.seen_menu")}>
                {kind === "mini" ? (
                  <div className="overflow-hidden rounded-[var(--r-card)] border border-line">
                    <div className="flex h-12 items-center gap-2 border-b border-line bg-muted px-3 text-[length:var(--t-14)] font-extrabold">
                      <FileText aria-hidden className="size-4" /> {t("devc.build.mini_title")}
                    </div>
                    <p className="m-0 p-4 text-[length:var(--t-12)] text-muted-foreground">{t("devc.build.mini_body")}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <span className={eyebrow}>{t("devc.build.menu_group")}</span>
                    {[t("devc.build.menu_all"), t("devc.build.menu_new")].map((label, i) => (
                      <span
                        key={label}
                        className="flex h-11 items-center gap-2 rounded-[var(--r-btn)] border border-line px-3 text-[length:var(--t-14)] font-bold"
                      >
                        {i ? <Plus aria-hidden className="size-4" /> : <FileText aria-hidden className="size-4" />}
                        <span className="flex-1">{label}</span>
                        <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                      </span>
                    ))}
                    <small className="mt-1 text-[length:var(--t-12)] text-muted-foreground">{t("devc.build.menu_rule")}</small>
                  </div>
                )}
              </Card>
              <Card title={t(`devc.build.kind.${kind}`)}>
                <KV rows={facts} />
              </Card>
            </>
          }
        />
      </Mid>
      <StepPanel
        steps={steps}
        ready={{
          title: t("devc.build.ready.title"),
          text: t("devc.build.ready.text"),
          act: { label: t("devc.read_docs"), note: t("devc.build.ready.note"), run: () => window.location.assign(d.docs) },
        }}
      />
    </>
  );
}
