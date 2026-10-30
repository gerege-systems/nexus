"use client";

import React, { useEffect, useRef, useState } from "react";
import { api } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { ArrowRight, Mic, Plus, SquarePen, Sparkles, Square, X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  cn,
} from "@gerege-systems/ui";

interface Message {
  role: "user" | "model";
  text: string;
  tools?: string[];
  degraded?: boolean;
}

const TARGETS = [
  ["mn", "Монгол"],
  ["en", "English"],
  ["ru", "Русский"],
  ["zh", "中文"],
  ["ko", "한국어"],
  ["ja", "日本語"],
] as const;

const SUGGESTIONS = ["ai.suggest.apps", "ai.suggest.audit"] as const;

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.readAsDataURL(blob);
  });
}
function play(audio: { mime: string; data: string }) {
  new Audio(`data:${audio.mime};base64,${audio.data}`).play().catch(() => undefined);
}

// The small round-ended buttons under an answer and a translation.
const CHIP =
  "inline-flex h-7 items-center rounded-full border border-line px-2.5 text-xs font-bold text-muted outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring";
const ROUND =
  "flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4";

/** The assistant's mark: the spark on a violet square. */
function Mark() {
  return (
    <span
      aria-hidden
      className="tone-violet flex size-[30px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--tone-fg)] text-on-accent"
    >
      <Sparkles className="size-3.5" />
    </span>
  );
}

/**
 * The copilot: a trigger for the header, and the panel it opens from the right
 * (the 2026-10 «AI Туслах — баруунаас гарч ирэх самбар» design).
 *
 * The panel is a design-system Sheet, non-modal on purpose. It sits under the
 * header rather than over it, so the control that opened it stays visible and
 * can close it again, and it does not take the page's pointer: this is a
 * copilot, and the work it is asked about has to stay readable — and
 * clickable — behind it. The page is only tinted. Escape still closes it, as
 * it does every other layer in this shell. The conversation is state of this
 * component, not of the sheet, so shutting the panel does not lose it.
 *
 * `className` reaches the panel: the workarea's ribbon is shorter than the
 * browser header, and the panel starts where the chrome above it ends.
 */
export default function AICopilot({ className, variant = "classic" }: { className?: string; variant?: "classic" | "v2" }) {
  const { t, locale } = useI18n();
  const greeting = (): Message[] => [{ role: "model", text: t("ai.message.greeting") }];
  const [open, setOpen] = useState(false),
    [prompt, setPrompt] = useState(""),
    [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"chat" | "translate">("chat"),
    [target, setTarget] = useState("en"),
    [recording, setRecording] = useState(false);
  const [messages, setMessages] = useState<Message[]>(greeting);
  const [source, setSource] = useState(""),
    [translated, setTranslated] = useState(""),
    [failure, setFailure] = useState("");
  const recorder = useRef<MediaRecorder | null>(null),
    chunks = useRef<Blob[]>([]),
    end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function ask(text?: string, audio?: { mime: string; data: string }) {
    const value = (text ?? prompt).trim();
    if ((!value && !audio) || loading) return;
    const shown = value || t("ai.message.voice_message");
    const prior = messages
      .filter((m) => !m.degraded)
      .slice(-20)
      .map(({ role, text }) => ({ role, text }));
    setMessages((m) => [...m, { role: "user", text: shown }]);
    setPrompt("");
    setLoading(true);
    try {
      const r = await api.chatAI({ prompt: value || undefined, audio, lang: locale, history: prior });
      setMessages((m) => [...m, { role: "model", text: r.reply || r.answer, tools: r.steps?.map((s) => s.tool), degraded: r.degraded }]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: "model", text: e instanceof Error && e.message ? e.message : t("ai.message.request_failed"), degraded: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function translate(audio?: { mime: string; data: string }) {
    const value = source.trim();
    if ((!value && !audio) || loading) return;
    setLoading(true);
    setFailure("");
    try {
      const r = await api.translateAI({ text: audio ? undefined : value, audio, target_lang: target });
      if (audio) setSource(r.source_text);
      setTranslated(r.translated);
    } catch (e) {
      setFailure(e instanceof Error && e.message ? e.message : t("ai.message.request_failed"));
    } finally {
      setLoading(false);
    }
  }

  async function toggleRecord() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      rec.onstop = async () => {
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType });
        const audio = { mime: rec.mimeType.split(";")[0], data: await toBase64(blob) };
        await (mode === "chat" ? ask(undefined, audio) : translate(audio));
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 30000);
    } catch {
      if (mode === "chat") setMessages((m) => [...m, { role: "model", text: t("ai.message.microphone_denied"), degraded: true }]);
      else setFailure(t("ai.message.microphone_denied"));
    }
  }

  async function speak(text: string) {
    try {
      play(await api.speakAI(text.slice(0, 2000)));
    } catch {
      /* response remains readable */
    }
  }

  const mic = (
    <button
      type="button"
      aria-label={recording ? t("web.action.stop_recording") : t("web.action.record_voice")}
      aria-pressed={recording}
      disabled={loading}
      onClick={() => void toggleRecord()}
      className={cn(ROUND, recording ? "bg-danger-solid text-on-danger" : "bg-background-muted text-muted hover:text-foreground")}
    >
      {recording ? <Square /> : <Mic />}
    </button>
  );

  // Escape closes the v2 drawer, as it does every other layer in this shell.
  useEffect(() => {
    if (variant !== "v2" || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant, open]);

  // The «багангүй» design's drawer: the full height on the right, over the
  // page and not tinting it, with the conversation on a near-white ground.
  if (variant === "v2") {
    const box =
      "grid shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4";
    const bubble = "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-[1.5]";
    return (
      <>
        <button
          type="button"
          aria-label={t("ai.view.title")}
          title={t("ai.view.title")}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "tone-violet grid size-[42px] shrink-0 place-items-center rounded-xl border border-[var(--tone-line)] outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]",
            open ? "bg-[var(--tone-ink)] text-white" : "bg-[var(--tone-soft)] text-[var(--tone-ink)]",
          )}
        >
          <Sparkles aria-hidden />
        </button>
        {open && (
          <aside
            role="dialog"
            aria-label={t("ai.view.title")}
            className="fixed inset-y-0 end-0 z-50 flex w-[400px] max-w-full flex-col border-s border-line bg-surface shadow-[-16px_0_40px_rgba(15,23,42,0.12)]"
          >
            <header className="flex h-[72px] shrink-0 items-center gap-2.5 border-b border-background-muted px-3.5">
              <span
                aria-hidden
                className="tone-violet grid size-9 shrink-0 place-items-center rounded-[11px] bg-[var(--tone-soft)] text-[var(--tone-ink)] [&_svg]:size-[18px]"
              >
                <Sparkles />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-[15px] text-foreground">{t("ai.view.title")}</b>
                <small className="truncate text-xs text-subtle">{t("ai.view.engine_note")}</small>
              </span>
              <button
                type="button"
                aria-label={t("ai.action.new_chat")}
                title={t("ai.action.new_chat")}
                disabled={loading}
                className={cn(box, "size-9")}
                onClick={() => {
                  setMessages(greeting());
                  setPrompt("");
                  setSource("");
                  setTranslated("");
                  setFailure("");
                }}
              >
                <Plus aria-hidden />
              </button>
              <button
                type="button"
                aria-label={t("base.action.close")}
                title={t("base.action.close")}
                className={cn(box, "size-9")}
                onClick={() => setOpen(false)}
              >
                <X aria-hidden />
              </button>
            </header>
            <div role="group" className="flex shrink-0 gap-1 border-b border-background-muted px-3.5 py-2">
              {(["chat", "translate"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={cn(
                    "h-[34px] rounded-full px-3.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    mode === value
                      ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                      : "font-semibold text-muted hover:bg-background-muted",
                  )}
                >
                  {value === "chat" ? t("ai.view.tab_chat") : t("ai.view.tab_translate")}
                </button>
              ))}
            </div>
            {mode === "chat" ? (
              <>
                <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background-subtle p-4" aria-live="polite">
                  {messages.map((m, i) => (
                    <React.Fragment key={i}>
                      {m.role === "user" ? (
                        <p className={cn(bubble, "m-0 self-end rounded-se-md bg-accent text-on-accent")}>{m.text}</p>
                      ) : (
                        <div className={cn(bubble, "self-start rounded-ss-md border border-line bg-surface text-foreground")}>
                          {m.text}
                          {m.tools?.length ? (
                            <span className="tone-violet mt-1.5 block text-xs font-semibold text-[var(--tone-ink)]">
                              {t("ai.view.source")}: {m.tools.join(" › ")}
                            </span>
                          ) : null}
                        </div>
                      )}
                      {i === 0 && (
                        <div className="tone-violet flex flex-wrap gap-1.5">
                          <span className="w-full text-[11px] font-bold tracking-[0.08em] text-subtle uppercase">
                            {t("ai.view.suggest")}
                          </span>
                          {SUGGESTIONS.map((key) => (
                            <button
                              key={key}
                              type="button"
                              disabled={loading}
                              onClick={() => void ask(t(key))}
                              className="h-[34px] rounded-full border border-[var(--tone-line)] bg-surface px-3 text-[13px] font-semibold text-[var(--tone-ink)] outline-none hover:bg-[var(--tone-soft)] focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {t(key)}
                            </button>
                          ))}
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                  {loading && (
                    <p className={cn(bubble, "m-0 animate-pulse self-start rounded-ss-md border border-line bg-surface text-subtle")}>
                      {t("ai.message.processing")}
                    </p>
                  )}
                  <div ref={end} />
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void ask();
                  }}
                  className="flex shrink-0 gap-2 border-t border-background-muted px-3.5 py-3"
                >
                  <input
                    aria-label={t("ai.view.placeholder")}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    maxLength={4000}
                    placeholder={t("ai.view.placeholder")}
                    autoFocus
                    className="h-[42px] min-w-0 flex-1 rounded-xl border border-line-strong bg-surface px-3 text-sm text-foreground outline-none placeholder:text-foreground-subtle focus-visible:border-accent"
                  />
                  <button
                    type="button"
                    aria-label={recording ? t("web.action.stop_recording") : t("web.action.record_voice")}
                    aria-pressed={recording}
                    disabled={loading}
                    onClick={() => void toggleRecord()}
                    className={cn(box, "size-[42px]", recording && "border-danger bg-danger-solid text-on-danger")}
                  >
                    {recording ? <Square aria-hidden /> : <Mic aria-hidden />}
                  </button>
                  <button
                    type="submit"
                    aria-label={t("web.action.send")}
                    disabled={loading || !prompt.trim()}
                    className="grid size-[42px] shrink-0 place-items-center rounded-full bg-accent text-on-accent outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4"
                  >
                    <ArrowRight aria-hidden />
                  </button>
                </form>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void translate();
                }}
                className="flex flex-1 flex-col gap-3 overflow-y-auto bg-background-subtle p-4"
              >
                <Select value={target} onValueChange={setTarget}>
                  <SelectTrigger size="sm" aria-label={t("ai.field.target_language")} className="w-48 rounded-xl bg-surface" />
                  <SelectContent>
                    {TARGETS.map(([code, label]) => (
                      <SelectItem key={code} value={code}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <textarea
                  aria-label={t("ai.view.translate_placeholder")}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  maxLength={4000}
                  placeholder={t("ai.view.translate_placeholder")}
                  className="min-h-[140px] resize-y rounded-xl border border-line-strong bg-surface p-3 text-sm leading-[1.6] text-foreground outline-none placeholder:text-foreground-subtle focus-visible:border-accent"
                />
                <output
                  aria-live="polite"
                  className={cn(
                    "min-h-[140px] whitespace-pre-wrap rounded-xl border border-line bg-surface p-3 text-sm leading-[1.6]",
                    failure ? "text-danger" : "text-muted",
                  )}
                >
                  {loading ? <span className="animate-pulse">{t("ai.message.processing")}</span> : failure || translated}
                </output>
                <span className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={loading || !source.trim()}
                    className="h-10 rounded-full bg-accent px-4 text-[13px] font-bold text-on-accent disabled:opacity-50"
                  >
                    {t("ai.action.translate")}
                  </button>
                  {translated && !loading && (
                    <button
                      type="button"
                      className="h-10 rounded-full border border-line-strong bg-surface px-4 text-[13px] font-bold text-foreground"
                      onClick={() => void navigator.clipboard?.writeText(translated).catch(() => undefined)}
                    >
                      {t("base.action.copy")}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={recording ? t("web.action.stop_recording") : t("web.action.record_voice")}
                    aria-pressed={recording}
                    disabled={loading}
                    onClick={() => void toggleRecord()}
                    className={cn(box, "ms-auto size-[42px]", recording && "border-danger bg-danger-solid text-on-danger")}
                  >
                    {recording ? <Square aria-hidden /> : <Mic aria-hidden />}
                  </button>
                </span>
              </form>
            )}
          </aside>
        )}
      </>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={t("ai.view.title")}
          title={t("ai.view.title")}
          className="tone-violet inline-flex size-10 items-center justify-center rounded-[12px] border border-line bg-surface text-muted outline-none transition-colors duration-[var(--duration-fast)] hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-[var(--tone-line)] data-[state=open]:bg-[var(--tone-soft)] data-[state=open]:text-[var(--tone-fg)] [&_svg]:size-[18px]"
        >
          <Sparkles aria-hidden />
        </button>
      </SheetTrigger>
      {/* The page behind, tinted — not covered: it stays clickable. */}
      {open && (
        <div
          aria-hidden
          className={cn("pointer-events-none fixed inset-x-0 top-[68px] bottom-0 z-40 bg-[rgb(15_26_74/0.08)] max-lg:bottom-16", className)}
        />
      )}
      <SheetContent
        side="right"
        showClose={false}
        aria-describedby={undefined}
        // Non-modal: a click on the page is work, not a request to close.
        onInteractOutside={(event) => event.preventDefault()}
        className={cn("top-[68px] h-auto w-[440px] max-w-full gap-0 border-s border-line p-0 shadow-none max-lg:bottom-16", className)}
      >
        <header className="flex h-[60px] shrink-0 items-center gap-2.5 border-b border-line ps-[18px] pe-3">
          <span
            aria-hidden
            className="tone-violet flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--tone-soft)] text-[var(--tone-fg)]"
          >
            <Sparkles className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <SheetTitle className="truncate text-sm font-bold">{t("ai.view.title")}</SheetTitle>
            <p className="truncate text-[11px] text-foreground-subtle">{t("ai.view.engine_note")}</p>
          </div>
          <button
            type="button"
            title={t("ai.action.new_chat")}
            aria-label={t("ai.action.new_chat")}
            disabled={loading}
            onClick={() => {
              setMessages(greeting());
              setPrompt("");
              setSource("");
              setTranslated("");
              setFailure("");
            }}
            className="flex size-[34px] items-center justify-center rounded-[10px] text-muted outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
          >
            <SquarePen aria-hidden />
          </button>
          <SheetClose asChild>
            <button
              type="button"
              title={t("base.action.close")}
              aria-label={t("base.action.close")}
              className="flex size-[34px] items-center justify-center rounded-[10px] text-muted outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
            >
              <X aria-hidden />
            </button>
          </SheetClose>
        </header>

        <div className="flex shrink-0 gap-1 border-b border-line px-[18px] py-2.5">
          {(["chat", "translate"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "tone-violet h-8 rounded-full px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === value
                  ? "bg-[var(--tone-soft)] font-bold text-[var(--tone-ink)]"
                  : "font-semibold text-muted hover:bg-background-muted",
              )}
            >
              {value === "chat" ? t("ai.view.tab_chat") : t("ai.view.tab_translate")}
            </button>
          ))}
        </div>

        {mode === "chat" ? (
          <>
            <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-[18px]" aria-live="polite">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <p
                    key={i}
                    className="max-w-[320px] self-end whitespace-pre-wrap rounded-[16px_4px_16px_16px] bg-accent px-3.5 py-2.5 text-sm leading-[1.55] text-on-accent"
                  >
                    {m.text}
                  </p>
                ) : (
                  <div key={i} className="flex gap-2.5">
                    <Mark />
                    <div className="flex min-w-0 flex-col gap-2">
                      {m.tools?.length ? (
                        <span className="flex flex-wrap gap-1">
                          {m.tools.map((tool) => (
                            <span
                              key={tool}
                              className="tone-teal rounded-full bg-[var(--tone-soft)] px-[9px] py-[3px] font-mono text-[11px] font-semibold text-[var(--tone-ink)]"
                            >
                              ✓ {tool}
                            </span>
                          ))}
                        </span>
                      ) : null}
                      <div className="tone-blue flex flex-col gap-2 rounded-[4px_16px_16px_16px] bg-[var(--tone-soft)] px-3.5 py-2.5 text-sm leading-[1.55] text-foreground">
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        {i > 0 && !m.degraded && (
                          <span>
                            <button type="button" className={cn(CHIP, "bg-surface")} onClick={() => void speak(m.text)}>
                              {t("ai.action.listen")}
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ),
              )}
              {loading && (
                <div className="flex gap-2.5">
                  <Mark />
                  <span className="animate-pulse py-1.5 text-sm text-foreground-muted">{t("ai.message.processing")}</span>
                </div>
              )}
              <div ref={end} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask();
              }}
              className="flex shrink-0 flex-col gap-2.5 border-t border-line px-[18px] pt-3 pb-[18px]"
            >
              <span className="flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={loading}
                    onClick={() => void ask(t(key))}
                    className="tone-violet rounded-full bg-[var(--tone-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--tone-ink)] outline-none hover:bg-[var(--tone-line)] focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t(key)}
                  </button>
                ))}
              </span>
              <span className="tone-violet flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--tone-line)] py-[5px] ps-4 pe-[5px] focus-within:border-[var(--tone-fg)]">
                <input
                  aria-label={t("ai.view.placeholder")}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  maxLength={4000}
                  placeholder={t("ai.view.placeholder")}
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
                />
                {mic}
                <button
                  type="submit"
                  aria-label={t("web.action.send")}
                  disabled={loading || !prompt.trim()}
                  className={cn(ROUND, "bg-[var(--tone-fg)] text-on-accent")}
                >
                  <ArrowRight aria-hidden />
                </button>
              </span>
            </form>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void translate();
            }}
            className="flex flex-1 flex-col gap-3 overflow-y-auto p-[18px]"
          >
            <span className="tone-blue flex items-center gap-1.5 self-start rounded-full bg-[var(--tone-soft)] ps-3 text-xs font-bold text-[var(--tone-ink)]">
              {t("ai.field.target_language")}:
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger
                  size="sm"
                  aria-label={t("ai.field.target_language")}
                  className="h-[34px] w-auto rounded-full border-0 bg-transparent ps-0 pe-3 text-xs font-bold text-[var(--tone-ink)] shadow-none"
                />
                <SelectContent>
                  {TARGETS.map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </span>
            <textarea
              aria-label={t("ai.view.translate_placeholder")}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              maxLength={4000}
              placeholder={t("ai.view.translate_placeholder")}
              className="min-h-[140px] resize-y rounded-[16px] border border-line bg-surface p-3.5 text-sm leading-[1.6] text-foreground outline-none placeholder:text-foreground-subtle focus-visible:ring-2 focus-visible:ring-ring"
            />
            <output
              aria-live="polite"
              className={cn(
                "min-h-[140px] whitespace-pre-wrap rounded-[16px] border border-line bg-background-subtle p-3.5 text-sm leading-[1.6]",
                failure ? "text-danger" : "text-foreground-muted",
              )}
            >
              {loading ? <span className="animate-pulse">{t("ai.message.processing")}</span> : failure || translated}
            </output>
            <span className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={loading || !source.trim()}
                className="tone-violet inline-flex h-8 items-center rounded-full bg-[var(--tone-fg)] px-3 text-xs font-bold text-on-accent outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                {t("ai.action.translate")}
              </button>
              {translated && !loading && (
                <>
                  <button
                    type="button"
                    className={cn(CHIP, "h-8 px-3")}
                    onClick={() => void navigator.clipboard?.writeText(translated).catch(() => undefined)}
                  >
                    {t("base.action.copy")}
                  </button>
                  <button type="button" className={cn(CHIP, "h-8 px-3")} onClick={() => void speak(translated)}>
                    {t("ai.action.listen")}
                  </button>
                </>
              )}
              <span className="ms-auto">{mic}</span>
            </span>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
