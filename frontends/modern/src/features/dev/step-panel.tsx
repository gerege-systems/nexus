"use client";

/**
 * The step panel (console-kit's other half): the goal's steps on one line — ✓ done (pressed: opened again, to change),
 * the yellow «Одоо — таны ээлж» card, ○ next — and the ONE main button at its foot that saves and moves on. On a
 * phone it is a sheet under the goal holding only the current step; its handle unfolds the rest.
 */
import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useDev } from "@/features/dev/console-data";
import { signIn } from "@/features/dev/developer-site";
import { MiniRows, eyebrow, mainButton, panel } from "@/features/dev/console-kit";

const ring = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export type Act = { label: string; note: string; run: () => Promise<unknown> | void; disabled?: boolean };
export type Step = {
  id: string;
  /** The open card's small-caps line: «Одоо — таны ээлж» unless said. */
  now?: string;
  name: string;
  /** Under its name: what it holds once done, what it is before. */
  what: string;
  done: boolean;
  title: string;
  text?: string;
  body?: ReactNode;
  act: Act;
};
export type Ready = Omit<Step, "id" | "name" | "what" | "done">;

/**
 * The step panel: the goal's steps on one line — ✓ done (pressed: opened again, to change), the open yellow card, ○
 * what follows — «Бусад» under them (`more` are steps opened from there, `extra` rows), and the one main button at the
 * foot. Every step done, the card is `ready`'s.
 */
export function StepPanel({
  steps,
  ready,
  more = [],
  extra,
  title,
  picked: pickedFrom,
}: {
  steps: Step[];
  ready: Ready;
  more?: Step[];
  extra?: ReactNode;
  title?: string;
  /** A step to open from outside (a row of «Бусад» that is a step). */
  picked?: [string, (id: string) => void];
}) {
  const { t } = useI18n();
  const { home } = useDev();
  const own = useState("");
  const [picked, setPicked] = pickedFrom ?? own;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState({ id: "", text: "" });
  const cur = [...steps, ...more].find((s) => s.id === picked) ?? steps.find((s) => !s.done);
  const card: Step = cur ?? { ...ready, id: "ready", name: "", what: "", done: true };
  const error = failed.id === card.id ? failed.text : "";
  const press = async () => {
    setBusy(true);
    setFailed({ id: "", text: "" });
    try {
      await card.act.run();
      setPicked("");
    } catch (e) {
      setFailed({ id: card.id, text: describeError(e, t) });
    } finally {
      setBusy(false);
    }
  };
  const shown: (Step | null)[] = cur && steps.includes(cur) ? steps : [...steps, null];
  const now = (
    <section aria-live="polite" className="rounded-[var(--r-card)] border border-[var(--c-yellow)] bg-[var(--c-yellow-soft)] p-4">
      <h3 className={cn(eyebrow, "text-[var(--c-ink)]")}>{card.now ?? t("devc.now")}</h3>
      <b className="mt-1 block text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">{card.title}</b>
      {card.text && <p className="m-0 mt-1 text-[length:var(--t-14)] text-muted-foreground">{card.text}</p>}
      {card.body && <div className="mt-3 flex flex-col gap-3">{card.body}</div>}
      {error && (
        <p role="alert" className="m-0 mt-2 text-[length:var(--t-14)] font-bold text-destructive">
          {error}
        </p>
      )}
    </section>
  );
  return (
    <aside
      aria-label={title ?? t("devc.setup")}
      className={cn(
        panel,
        "flex min-h-0 flex-col lg:overflow-hidden",
        "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:max-h-[85dvh] max-lg:rounded-b-none max-lg:border-[var(--c-yellow)] max-lg:bg-[var(--c-yellow-soft)] max-lg:shadow-lg",
        home && "max-lg:hidden",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? t("devc.fold") : t("devc.unfold")}
        onClick={() => setOpen((o) => !o)}
        className={cn("grid h-11 shrink-0 place-items-center lg:hidden", ring)}
      >
        <i aria-hidden className="h-1.5 w-10 rounded-full bg-[var(--c-yellow)]" />
      </button>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2 lg:pt-4">
        <h2 className={cn("m-0 px-1 text-[length:var(--t-20)] font-extrabold text-foreground", !open && "max-lg:hidden")}>
          {title ?? t("devc.setup")}
        </h2>
        <ol className="m-0 flex list-none flex-col p-0">
          {shown.map((s, i) => {
            const last = i === shown.length - 1;
            const line = !last && <span aria-hidden className="absolute start-[11px] top-7 bottom-0 w-0.5 bg-line" />;
            if (s === cur || s === null)
              return (
                <li key="now" className="relative flex gap-3 pb-3">
                  {line}
                  <i
                    aria-hidden
                    className="mt-4 size-6 shrink-0 rounded-full border-4 border-[var(--c-yellow-soft)] bg-[var(--c-yellow)] max-lg:hidden"
                  />
                  <div className="min-w-0 flex-1">{now}</div>
                </li>
              );
            return (
              <li key={s.id} className={cn("relative flex gap-3 pb-3", !open && "max-lg:hidden")}>
                {line}
                {s.done ? (
                  <i aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-success-solid text-primary-foreground">
                    <Check className="size-3.5" />
                  </i>
                ) : (
                  <i aria-hidden className="size-6 shrink-0 rounded-full border-2 border-line bg-surface" />
                )}
                {s.done ? (
                  <button
                    type="button"
                    onClick={() => setPicked(s.id)}
                    aria-label={t("devc.edit_step", { name: s.name })}
                    className={cn("-mt-2 flex min-h-11 min-w-0 flex-1 flex-col rounded-[var(--r-btn)] text-start hover:bg-muted", ring)}
                  >
                    <StepLine s={s} />
                  </button>
                ) : (
                  <span className="-mt-0.5 flex min-w-0 flex-1 flex-col">
                    <StepLine s={s} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {extra || more.length ? (
          <section className={cn("flex flex-col gap-1 border-t border-line pt-3", !open && "max-lg:hidden")}>
            <h3 className={eyebrow}>{t("devc.more")}</h3>
            <MiniRows
              rows={more.map((m) => ({
                id: m.id,
                name: m.name,
                what: m.what,
                action: { label: t("devc.open"), run: () => setPicked(m.id) },
              }))}
            />
            {extra}
          </section>
        ) : null}
      </div>
      <footer className="flex shrink-0 flex-col gap-1.5 border-t border-line p-4 max-lg:border-0 max-lg:pt-0">
        <button type="button" className={mainButton} disabled={busy || card.act.disabled} onClick={() => void press()}>
          {card.act.label}
          <ArrowRight aria-hidden />
        </button>
        <p className="m-0 text-center text-[length:var(--t-12)] text-muted-foreground">{card.act.note}</p>
      </footer>
    </aside>
  );
}

/** A stranger's first step on every goal: signing in (the steps after it are read, not yet done). */
export function useSignInStep(path: string): Step[] {
  const { t } = useI18n();
  const { me } = useDev();
  if (me) return [];
  return [
    {
      id: "signin",
      name: t("devc.signin.name"),
      what: t("devc.signin.what"),
      done: false,
      title: t("devc.signin.title"),
      text: t("devc.signin.text"),
      act: { label: t("devc.sign_in"), note: t("devc.signin.note"), run: () => signIn(path) },
    },
  ];
}

function StepLine({ s }: { s: Step }) {
  return (
    <>
      <b className="text-[length:var(--t-14)] font-extrabold text-foreground">{s.name}</b>
      <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{s.what}</small>
    </>
  );
}
