"use client";

import "./kiosk.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Accessibility,
  ArrowDownToLine,
  Check,
  ChevronLeft,
  Clock3,
  Contrast,
  Cpu,
  CreditCard,
  Globe,
  Hand,
  Home,
  Info,
  Mic,
  Printer,
  QrCode,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Smartphone,
  Volume2,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import { api } from "@/shell/api";
import { getShell, invokeShell, SHELL_METHODS } from "@/shell/shell";
import { LOCALES, useI18n, type Locale } from "@/shared/i18n";
import { MenuIcon } from "@/shell/icons";
import { endSession, useIdle } from "./parts";
import { initials, registryNumber, shortName, useLineData } from "./use-line-data";
import { MockEIDApprove } from "@/shared/mock-eid-approve";

const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

/**
 * The self-service point, drawn from its design board screen by screen.
 *
 * One visit is one session: attract (01) → eID on the kiosk itself (03) →
 * «is this you?» with the person masked (04) → the services this person has
 * (02) → done (08), which erases the session and comes back to 01. Every touch
 * restarts the idle count; its last WARN seconds ask «Та байна уу?» (09).
 * Accessibility (10) is for this visit only. Staff mode (11) opens from a
 * three-second press on the clock and an administrator's eID; from it the
 * kiosk can be paused (12), which is this device's own state.
 *
 * The board's 05–07 (a service's steps, payment, queue ticket) are a service's
 * screens, not the kiosk's: the directory opens the service, and the service
 * draws them. The directory comes after eID rather than before: what a person
 * may use is only known once the platform knows who they are.
 */
const IDLE = 120;
const WARN = 15;
const DONE = 8;
const EID_TIMEOUT = 120;
const CONFIRMED = "kiosk.confirmed";
const PAUSED = "kiosk.paused";
const STATS = "kiosk.stats";

type Step = "attract" | "eid" | "confirm" | "services" | "done";
type Scale = 1 | 1.15 | 1.3;
type Stats = { day: string; sessions: number; errors: number };

// ─── small helpers ──────────────────────────────────────────────────────────

function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: the kiosk forgets, which is the safe side */
  }
}

const today = () => new Date().toISOString().slice(0, 10);

function bumpStat(field: "sessions" | "errors") {
  const s = load<Stats>(STATS);
  const next = s?.day === today() ? s : { day: today(), sessions: 0, errors: 0 };
  next[field] += 1;
  save(STATS, next);
}

/** «УБ99112233» → «УБ••••••33», as the board draws it. */
function maskRegistry(id: string): string {
  return id.length <= 4 ? "••••" : `${id.slice(0, 2)}${"•".repeat(Math.max(id.length - 4, 2))}${id.slice(-2)}`;
}

const fmtSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function useNow(): string {
  const [now, setNow] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

function Ring({ value, total, size }: { value: number; total: number; size: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <span className="kx-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#f3ece1" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="#c8791a"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / total)}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <b style={{ fontSize: `calc(${size} * .36)` }}>{value}</b>
    </span>
  );
}

function Timer({ s }: { s: number }) {
  return (
    <span className={`kx-tmr${s <= WARN ? " is-warn" : ""}`}>
      <Clock3 />
      {fmtSeconds(s)}
    </span>
  );
}

function Toggle({
  icon,
  title,
  hint,
  on,
  set,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  on: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={on} className="kx-ar" onClick={() => set(!on)}>
      <i className="ic">{icon}</i>
      <span>
        <b>{title}</b>
        <small>{hint}</small>
      </span>
      <span className="kx-tg" aria-hidden="true" />
    </button>
  );
}

// ─── eID on the kiosk ───────────────────────────────────────────────────────

type EIDStart = { session_id: string; device_link_url?: string; verification_code: string; expires_at?: string; qr_refresh?: boolean };
type EIDPhase = "idle" | "starting" | "waiting" | "done" | "expired" | "refused" | "error";

/**
 * e-ID Mongolia, QR or registry → push, polled one request at a time (as
 * src/features/auth/eid-login). The platform sets the session cookie when the poll
 * answers COMPLETE — the kiosk is the browser signing in.
 */
function useEID(onDone: () => void) {
  const [phase, setPhase] = useState<EIDPhase>("idle");
  const [start, setStart] = useState<EIDStart | null>(null);
  // The QR frame names its session: a refresh answering after a new session began would otherwise draw the
  // old session's QR beside the new one's code, and the eID app would show a code not the one on this screen.
  const [qr, setQR] = useState<{ id: string; url: string } | null>(null);
  const ticket = useRef(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  const stop = useCallback(() => {
    ticket.current += 1;
    setPhase("idle");
    setStart(null);
  }, []);

  const begin = useCallback(async (method: "qr" | "push", registry = "") => {
    const mine = ++ticket.current;
    setPhase("starting");
    setStart(null);
    setQR(null);
    try {
      const data = (
        method === "qr" ? await api.startEID("") : await api.startEIDByNationalID(registry.trim().toUpperCase(), "")
      ) as EIDStart;
      if (ticket.current !== mine) return;
      setStart(data);
      setPhase("waiting");
      const deadline = data.expires_at ? Date.parse(data.expires_at) : Date.now() + EID_TIMEOUT * 1000;
      let failures = 0;
      while (ticket.current === mine) {
        if (Date.now() >= deadline) {
          setPhase("expired");
          return;
        }
        try {
          const res = await api.pollEID(data.session_id);
          if (ticket.current !== mine) return;
          failures = 0;
          if (res.state === "COMPLETE") {
            setPhase("done");
            done.current();
            return;
          }
          if (res.state === "EXPIRED") {
            setPhase("expired");
            return;
          }
          if (res.state === "REFUSED") {
            setPhase("refused");
            return;
          }
        } catch {
          if (++failures > 3) {
            setPhase("error");
            bumpStat("errors");
            return;
          }
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    } catch {
      if (ticket.current === mine) {
        setPhase("error");
        bumpStat("errors");
      }
    }
  }, []);

  // A v3 QR is redrawn every second from /auth/eid/qr.
  useEffect(() => {
    if (phase !== "waiting" || !start?.qr_refresh) return;
    let busy = false;
    const id = setInterval(async () => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const res = await api.refreshEIDQR(start.session_id);
        if (res?.device_link_url) setQR({ id: start.session_id, url: res.device_link_url });
      } catch {
        /* keep the last frame */
      }
      busy = false;
    }, 1000);
    return () => clearInterval(id);
  }, [phase, start]);

  useEffect(
    () => () => {
      ticket.current += 1;
    },
    [],
  );
  const frame = start ? (qr?.id === start.session_id ? qr.url : (start.device_link_url ?? "")) : "";
  return { phase, start, frame, begin, stop };
}

// ─── the kiosk ──────────────────────────────────────────────────────────────

export default function KioskLine() {
  const { t, locale, setLocale, setLocaleEnabled } = useI18n();
  const data = useLineData();
  const now = useNow();
  const online = useOnline();
  const [step, setStep] = useState<Step>("attract");
  const [a11y, setA11y] = useState(false);
  const [scale, setScale] = useState<Scale>(1);
  const [contrast, setContrast] = useState(false);
  const [voice, setVoice] = useState(false);
  const [bottom, setBottom] = useState(false);
  const [doneLeft, setDoneLeft] = useState(DONE);
  const [paused, setPaused] = useState<{ until: string } | null>(null);
  const [staff, setStaff] = useState<"off" | "signin" | "on">("off");
  const [staffError, setStaffError] = useState("");

  useEffect(() => {
    setPaused(load<{ until: string }>(PAUSED));
  }, []);

  // Signed in (back from eID, or a reload mid-visit): ask «is this you?» before
  // anything of theirs — unless they already said so during this visit.
  useEffect(() => {
    if (data.state !== "ready" || staff !== "off") return;
    setStep(load<string>(CONFIRMED) === "1" ? "services" : "confirm");
  }, [data.state, staff]);

  const pickLocale = useCallback(
    (code: Locale) => {
      setLocaleEnabled(code, true);
      setLocale(code);
    },
    [setLocale, setLocaleEnabled],
  );

  const resetVisit = useCallback(() => {
    setStep("attract");
    setA11y(false);
    setScale(1);
    setContrast(false);
    setVoice(false);
    setBottom(false);
    if (locale !== "mn") setLocale("mn");
    data.reload();
  }, [data, locale, setLocale]);

  const finish = useCallback(async () => {
    save(CONFIRMED, null);
    setStep("done");
    setDoneLeft(DONE);
    await endSession();
  }, []);

  const inVisit = step === "eid" || step === "confirm" || step === "services";
  const idle = useIdle(IDLE, inVisit && staff === "off", () => void finish());

  useEffect(() => {
    if (step !== "done") return;
    const id = setInterval(
      () =>
        setDoneLeft((n) => {
          if (n <= 1) {
            clearInterval(id);
            resetVisit();
            return 0;
          }
          return n - 1;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [step, resetVisit]);

  const eid = useEID(() => {
    bumpStat("sessions");
    data.reload();
  });

  // Staff mode: an administrator signs in with eID like anyone. eID lands in
  // the person's own home, where nobody is an administrator, so their
  // organisations are tried in turn; the first one they administer is where the
  // kiosk stays. Anybody else is signed straight out again.
  const reload = data.reload;
  useEffect(() => {
    if (staff !== "signin" || data.state !== "ready") return;
    if (data.me?.is_admin) {
      setStaff("on");
      setStaffError("");
      return;
    }
    let cancelled = false;
    void (async () => {
      const orgs = (data.tenants?.tenants ?? []).filter((one) => one.id !== data.tenants?.current && one.kind !== "person");
      for (const org of orgs) {
        try {
          await api.switchTenant(org.id);
          if ((await api.getMe()).is_admin) {
            if (!cancelled) {
              setStaff("on");
              setStaffError("");
              reload();
            }
            return;
          }
        } catch {
          /* not this one */
        }
      }
      if (cancelled) return;
      setStaffError(t("line.kx.staff_denied"));
      setStaff("off");
      void endSession().then(resetVisit);
    })();
    return () => {
      cancelled = true;
    };
  }, [staff, data.state, data.me, data.tenants, reload, t, resetVisit]);

  // The voice guide reads each screen's heading.
  useEffect(() => {
    if (!voice || typeof speechSynthesis === "undefined") return;
    const heading = document.querySelector(".kx h1")?.textContent;
    if (!heading) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(heading);
    u.lang = locale === "mn" ? "mn-MN" : locale;
    speechSynthesis.speak(u);
  }, [voice, step, a11y, locale]);

  // A three-second press on the clock opens staff mode. A touchscreen turns a
  // long press into a context menu or a cancelled pointer, so both are
  // swallowed, and the release is listened for on the window, wherever the
  // finger ends up. The clock fills while held, so staff can see it counting.
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const holdEnd = useCallback(() => {
    if (press.current) clearTimeout(press.current);
    press.current = null;
    setHolding(false);
  }, []);
  const holdStart = (e: React.PointerEvent) => {
    e.preventDefault();
    holdEnd();
    setHolding(true);
    press.current = setTimeout(() => {
      setHolding(false);
      setStaffError("");
      setStaff("signin");
      setStep("eid");
    }, 3000);
    window.addEventListener("pointerup", holdEnd, { once: true });
  };
  const clock = (
    <span
      className={`kx-tm kx-hold${holding ? " is-holding" : ""}`}
      onPointerDown={holdStart}
      onPointerCancel={holdEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      {now}
    </span>
  );
  const pointBar = (
    <header className="kx-tb">
      <span className="kx-lgk">
        <ShieldCheck />
      </span>
      Gerege · {t("line.kx.point")}
      <span className="sp" />
      {clock}
    </header>
  );

  const rootClass = `kx${contrast ? " is-contrast" : ""}${bottom ? " is-bottom" : ""}`;
  const style = { ["--k" as string]: scale };

  if (staff === "on") {
    return (
      <div className={`${rootClass} kx-stf`} style={style}>
        <Staff
          paused={paused}
          onPause={(until) => {
            save(PAUSED, { until });
            setPaused({ until });
          }}
          onResume={() => {
            save(PAUSED, null);
            setPaused(null);
          }}
          onExit={() => {
            setStaff("off");
            void endSession().then(resetVisit);
          }}
        />
      </div>
    );
  }

  if (paused && staff === "off") {
    return (
      <div className={rootClass} style={style}>
        <div className="kx-inner">
          {pointBar}
          <main className="kx-ct kx-ps">
            <span className="kx-pico">
              <Wrench />
            </span>
            <h1 className="kx-h">{t("line.kx.paused_title")}</h1>
            <p className="kx-sub">{t("line.kx.paused_body")}</p>
            {paused.until && (
              <span className="kx-until">
                <Clock3 />
                {t("line.kx.paused_until", { time: paused.until })}
              </span>
            )}
            <div className="kx-card kx-alt">
              <i>
                <Globe />
              </i>
              <div>
                <b>{t("line.kx.online")}</b>
                <small className="mono">{typeof location === "undefined" ? "" : location.host.replace(/^kiosk\./, "")}</small>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className={`${rootClass}${step === "attract" ? " kx-att" : ""}`} style={style}>
      {!online && (
        <p className="kx-offline">
          <WifiOff />
          {t("line.kx.offline")}
        </p>
      )}
      <div className="kx-inner">
        {step === "attract" && (
          <>
            {pointBar}
            <button type="button" className="kx-att-body" onClick={() => setStep("eid")}>
              <h1>{t("line.kiosk.hello")}</h1>
              <p className="s1">{t("line.kiosk.attract_lede")}</p>
              <span className="kx-touch">
                <i>
                  <Hand />
                </i>
              </span>
              <p className="go">{t("line.kx.touch")}</p>
            </button>
            {staffError && <p className="kx-eidn">{staffError}</p>}
            <div className="kx-langs" role="group" aria-label={t("line.field.language")}>
              {LOCALES.map((one) => (
                <button
                  key={one.code}
                  type="button"
                  lang={one.code}
                  aria-pressed={locale === one.code}
                  onClick={() => pickLocale(one.code)}
                >
                  {one.label}
                </button>
              ))}
            </div>
            <p className="kx-eidn">
              <Smartphone />
              {t("line.kiosk.eid_ready")}
            </p>
          </>
        )}

        {step === "eid" && <EIDScreen eid={eid} staff={staff === "signin"} seconds={idle.left} />}

        {step === "confirm" && data.state === "ready" && (
          <>
            <header className="kx-tb">
              <span className="kx-lgk">
                <ShieldCheck />
              </span>
              {t("line.kx.identity")}
              <span className="sp" />
              <Timer s={idle.left} />
            </header>
            <main className="kx-ct">
              <h1 className="kx-h">{t("line.kiosk.is_this_you")}</h1>
              <div className="kx-card kx-idc">
                <div className="kx-idh">
                  <span className="kx-av" aria-hidden="true">
                    {initials(data.me?.name)}
                  </span>
                  <div>
                    <b>{shortName(data.me?.name)}</b>
                    <span className="kx-ok">{t("line.state.eid_verified")}</span>
                  </div>
                </div>
                {registryNumber(data.profile) && (
                  <div className="kx-kv">
                    {t("line.field.registry")}
                    <b>{maskRegistry(registryNumber(data.profile))}</b>
                  </div>
                )}
                <div className="kx-kv">
                  {t("line.field.workspace")}
                  <b>{data.me?.tenant_name}</b>
                </div>
                <div className="kx-kv">
                  {t("line.kx.source")}
                  <b>e-ID Mongolia</b>
                </div>
              </div>
              <p className="kx-note">
                <ShieldCheck />
                {t("line.kx.privacy")}
              </p>
              <button
                type="button"
                className="kx-btn p"
                onClick={() => {
                  save(CONFIRMED, "1");
                  setStep("services");
                }}
              >
                {t("line.kiosk.yes_continue")}
              </button>
              <button type="button" className="kx-btn s" onClick={() => void finish()}>
                {t("line.kiosk.not_me")}
              </button>
            </main>
          </>
        )}

        {step === "services" && <Services data={data} seconds={idle.left} />}

        {step === "done" && (
          <>
            {pointBar}
            <main className="kx-ct kx-dn">
              <span className="kx-okc">
                <Check />
              </span>
              <h1 className="kx-h">{t("line.kiosk.thanks")}</h1>
              <p className="kx-note">
                <ShieldCheck />
                {t("line.kiosk.erased")}
              </p>
              <div className="kx-card kx-cd">
                <Ring value={doneLeft} total={DONE} size="calc(var(--u) * 64)" />
                <p>{t("line.kx.restart", { seconds: doneLeft })}</p>
              </div>
              <button type="button" className="kx-btn p" onClick={resetVisit}>
                {t("line.kiosk.finish_now")}
              </button>
            </main>
          </>
        )}

        {step !== "attract" && step !== "done" && (
          <nav className="kx-bb" aria-label={t("line.nav.label")}>
            <button
              type="button"
              onClick={() => {
                if (data.state === "ready") setStep("services");
                else {
                  eid.stop();
                  setStep("attract");
                }
              }}
            >
              <Home />
              {t("line.nav.home")}
            </button>
            <button
              type="button"
              disabled={step !== "eid"}
              onClick={() => {
                eid.stop();
                setStaff("off");
                setStep("attract");
              }}
            >
              <ChevronLeft />
              {t("line.action.back")}
            </button>
            <button type="button" onClick={() => setA11y(true)}>
              <Accessibility />
              {t("line.kiosk.access")}
            </button>
            {data.state === "ready" ? (
              <button type="button" className="x" onClick={() => void finish()}>
                <X />
                {t("line.kiosk.end")}
              </button>
            ) : (
              <button type="button" className="x" onClick={() => pickLocale(locale === "mn" ? "en" : "mn")}>
                <Globe />
                {locale.toUpperCase()}
              </button>
            )}
          </nav>
        )}
      </div>

      {inVisit && idle.left <= WARN && staff === "off" && (
        <div className="kx-ovl">
          <div className="kx-mdl" role="alertdialog" aria-labelledby="kx-idle">
            <Ring value={idle.left} total={WARN} size="calc(var(--u) * 104)" />
            <h2 id="kx-idle">{t("line.kiosk.still_there")}</h2>
            <p>{t("line.kiosk.idle_body", { seconds: idle.left })}</p>
            <button type="button" className="kx-btn p" onClick={idle.reset}>
              {t("line.kiosk.yes_continue")}
            </button>
            <button type="button" className="kx-btn s" onClick={() => void finish()}>
              {t("line.kiosk.end")}
            </button>
          </div>
        </div>
      )}

      {a11y && (
        <div className="kx-ovl" onClick={() => setA11y(false)}>
          <div className="kx-mdl kx-mdl--sheet" role="dialog" aria-labelledby="kx-a11y" onClick={(e) => e.stopPropagation()}>
            <h2 id="kx-a11y" className="kx-h">
              {t("line.kiosk.a11y_title")}
            </h2>
            <p className="kx-lbl">{t("line.kiosk.text_size")}</p>
            <div className="kx-sz">
              {([1, 1.15, 1.3] as Scale[]).map((one, i) => (
                <button
                  key={one}
                  type="button"
                  aria-pressed={scale === one}
                  onClick={() => setScale(one)}
                  style={{ fontSize: `calc(var(--u) * ${12 + i * 3})` }}
                >
                  {["A", "A+", "A++"][i]}
                </button>
              ))}
            </div>
            <div className="kx-card">
              <Toggle
                icon={<Contrast />}
                title={t("line.kiosk.contrast")}
                hint={t("line.kiosk.contrast_hint")}
                on={contrast}
                set={setContrast}
              />
              <Toggle icon={<Volume2 />} title={t("line.kx.voice")} hint={t("line.kx.voice_hint")} on={voice} set={setVoice} />
              <Toggle icon={<ArrowDownToLine />} title={t("line.kx.bottom")} hint={t("line.kx.bottom_hint")} on={bottom} set={setBottom} />
            </div>
            <p className="kx-lbl">{t("line.field.language")}</p>
            <div className="kx-lg7">
              {LOCALES.map((one) => (
                <button
                  key={one.code}
                  type="button"
                  lang={one.code}
                  aria-pressed={locale === one.code}
                  onClick={() => pickLocale(one.code)}
                >
                  {one.code === "zh" ? "中文" : one.code === "ar" ? "عربي" : one.code.toUpperCase()}
                </button>
              ))}
            </div>
            <button type="button" className="kx-btn p" onClick={() => setA11y(false)}>
              {t("line.action.done")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── 03 eID ─────────────────────────────────────────────────────────────────

function EIDScreen({ eid, staff, seconds }: { eid: ReturnType<typeof useEID>; staff: boolean; seconds: number }) {
  const { t } = useI18n();
  const [method, setMethod] = useState<"qr" | "push">("qr");
  const [registry, setRegistry] = useState("");
  const { phase, start, frame, begin } = eid;

  // The QR starts by itself; a push waits for the registry number.
  useEffect(() => {
    if (method === "qr" && phase === "idle") void begin("qr");
  }, [method, phase, begin]);

  const failed = phase === "expired" || phase === "refused" || phase === "error";
  // The whole code as the eID app shows it: one cut to the board's four boxes is a different code from the one matched.
  const code = (start?.verification_code || "    ").split("");

  return (
    <>
      <header className="kx-tb">
        <span className="kx-lgk">
          <ShieldCheck />
        </span>
        {staff ? t("line.kx.staff") : t("line.kx.identify_bar")}
        <span className="sp" />
        <Timer s={seconds} />
      </header>
      <main className="kx-ct">
        <h1 className="kx-h">{staff ? t("line.kx.staff_signin") : t("line.kx.identify")}</h1>
        <div className="kx-seg" role="group">
          <button
            type="button"
            aria-pressed={method === "qr"}
            onClick={() => {
              eid.stop();
              setMethod("qr");
            }}
          >
            <QrCode />
            {t("line.kx.by_qr")}
          </button>
          <button
            type="button"
            aria-pressed={method === "push"}
            onClick={() => {
              eid.stop();
              setMethod("push");
            }}
          >
            <Smartphone />
            {t("line.kx.by_push")}
          </button>
        </div>

        {failed ? (
          <div className="kx-card kx-qrc">
            <p className="kx-err">
              <Info />
              {phase === "error" ? t("line.kx.eid_error") : t("line.kx.eid_failed")}
            </p>
            <p>{t("line.kx.eid_failed_hint")}</p>
            <button type="button" className="kx-btn p" onClick={() => void begin(method, registry)}>
              <RefreshCw />
              {t("line.kx.retry")}
            </button>
          </div>
        ) : method === "push" && phase === "idle" ? (
          <form
            className="kx-card kx-qrc"
            onSubmit={(e) => {
              e.preventDefault();
              if (registry.trim().length >= 8) void begin("push", registry);
            }}
          >
            <input
              className="kx-rd"
              value={registry}
              onChange={(e) => setRegistry(e.target.value)}
              placeholder={t("line.kx.registry_ph")}
              aria-label={t("line.field.registry")}
              autoFocus
              maxLength={10}
            />
            <button type="submit" className="kx-btn p" disabled={registry.trim().length < 8}>
              {t("line.kx.send_push")}
            </button>
          </form>
        ) : (
          <div className="kx-card kx-qrc">
            {method === "qr" && (
              <span className="kx-qrf">
                {frame ? <QRCodeSVG value={frame} level="M" /> : <span className="kx-skel" style={{ width: "82%", height: "82%" }} />}
              </span>
            )}
            <p>{method === "qr" ? t("line.kx.qr_hint") : t("line.kx.push_hint")}</p>
            <p className="kx-lbl">{t("line.kx.code")}</p>
            <div className="kx-code" aria-label={t("line.kx.code")}>
              {code.map((c, i) => (
                <b key={i}>{c.trim() || "·"}</b>
              ))}
            </div>
            <p>{t("line.kx.code_hint")}</p>
            <MockEIDApprove session={start} />
            <p className="kx-wait">
              <span className="kx-dotp">
                <i />
                <i />
                <i />
              </span>
              {t("line.kx.waiting")}
            </p>
          </div>
        )}
      </main>
    </>
  );
}

// ─── 02 services ────────────────────────────────────────────────────────────

type Recognizer = {
  lang: string;
  start: () => void;
  onresult: ((e: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onend: (() => void) | null;
};

function Services({ data, seconds }: { data: ReturnType<typeof useLineData>; seconds: number }) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");
  const [listening, setListening] = useState(false);
  const [Recognition, setRecognition] = useState<(new () => Recognizer) | null>(null);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (R) setRecognition(() => R);
  }, []);

  const listen = () => {
    if (!Recognition || listening) return;
    const r = new Recognition();
    r.lang = locale === "mn" ? "mn-MN" : locale;
    r.onresult = (e) => setQuery(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.apps.filter((a) => a.name.toLowerCase().includes(q)) : data.apps;
  }, [data.apps, query]);

  return (
    <>
      <header className="kx-tb">
        <span className="kx-lgk">
          <ShieldCheck />
        </span>
        {shortName(data.me?.name)}
        <span className="sp" />
        <Timer s={seconds} />
      </header>
      <main className="kx-ct">
        <h1 className="kx-h">{t("line.kiosk.what_to_do")}</h1>
        <label className="kx-srch">
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("line.kiosk.search")}
            aria-label={t("line.kiosk.search")}
          />
          {Recognition && (
            <button type="button" className={`kx-mic${listening ? " is-on" : ""}`} onClick={listen} aria-label={t("line.kx.voice_search")}>
              <Mic />
            </button>
          )}
        </label>
        {shown.length === 0 ? (
          <p className="kx-empty">{t("line.empty.apps")}</p>
        ) : (
          <ul className="kx-tiles">
            {shown.map((app) => (
              <li key={app.id}>
                <Link href={app.path} className="kx-tile">
                  <i>
                    <MenuIcon name={app.icon} />
                  </i>
                  <b>{app.name}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

// ─── 11 staff ───────────────────────────────────────────────────────────────

function Staff({
  paused,
  onPause,
  onResume,
  onExit,
}: {
  paused: { until: string } | null;
  onPause: (until: string) => void;
  onResume: () => void;
  onExit: () => void;
}) {
  const { t } = useI18n();
  const [shell] = useState(() => getShell());
  const [identity, setIdentity] = useState<{ id?: string; name?: string } | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [version, setVersion] = useState("");
  const [until, setUntil] = useState("15:00");
  const [stats] = useState(() => {
    const s = load<Stats>(STATS);
    return s?.day === today() ? s : { day: today(), sessions: 0, errors: 0 };
  });

  useEffect(() => {
    if (shell)
      void invokeShell<{ id?: string; name?: string }>(SHELL_METHODS.DEVICE_IDENTITY, {}).then((r) => {
        if (r.ok) setIdentity(r.value);
      });
    const t0 = performance.now();
    void api.platformHealth().then((h) => {
      setLatency(Math.round(performance.now() - t0));
      setVersion(h?.version ?? "");
    });
  }, [shell]);

  return (
    <div className="kx-inner">
      <header className="kx-tb">
        <Wrench />
        {t("line.kx.staff")}
        <span className="kx-pin">
          <Check />
          eID · {t("line.state.admin")}
        </span>
      </header>
      <main className="kx-ct">
        <div className="kx-dev">
          {t("line.kx.device")}
          <b>{identity?.name || identity?.id || (shell ? shell.platform : t("line.kx.browser"))}</b>
        </div>
        <div className="kx-card">
          <div className="kx-srow">
            <Printer />
            {t("line.kx.printer")}
            <span className={shell ? "" : "is-off"}>{shell ? t("line.kx.ready") : t("line.kx.browser_print")}</span>
          </div>
          <div className="kx-srow">
            <CreditCard />
            {t("line.kx.card_terminal")}
            <span className="is-off">{t("line.kx.not_connected")}</span>
          </div>
          <div className="kx-srow">
            <Wifi />
            {t("line.kx.network")}
            <span className={latency === null ? "is-off" : latency > 300 ? "is-warn" : ""}>{latency === null ? "—" : `${latency} ms`}</span>
          </div>
          <div className="kx-srow">
            <Cpu />
            {t("line.kx.version")}
            <span>
              {version || "—"}
              {shell ? ` · ${shell.platform} ${shell.version}` : ""}
            </span>
          </div>
          <div className="kx-srow">
            <ScrollText />
            {t("line.kx.state")}
            <span className={paused ? "is-warn" : ""}>
              {paused ? t("line.kx.paused_until", { time: paused.until }) : t("line.kx.running")}
            </span>
          </div>
        </div>
        {!paused && (
          <label className="kx-dev">
            {t("line.kx.resume_at")}
            <input className="kx-stime" type="time" value={until} onChange={(e) => setUntil(e.target.value)} style={{ width: "auto" }} />
          </label>
        )}
        <div className="kx-sbtn">
          <button type="button" onClick={() => window.print()}>
            {t("line.kx.test_print")}
          </button>
          <button type="button" onClick={() => location.reload()}>
            {t("line.kx.reload")}
          </button>
          {paused ? (
            <button type="button" className="p" onClick={onResume}>
              {t("line.kx.resume")}
            </button>
          ) : (
            <button type="button" className="d" onClick={() => onPause(until)}>
              {t("line.kx.stop")}
            </button>
          )}
          <button type="button" onClick={onExit}>
            {t("line.kx.exit")}
          </button>
        </div>
        <p className="kx-sfoot">{t("line.kx.today", { sessions: stats.sessions, errors: stats.errors })}</p>
      </main>
    </div>
  );
}
