"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/shell/api";
import { describeCode } from "@/shared/api/error";
import { writeEIDSession } from "@/features/auth/eid-session";
import { useI18n } from "@/shared/i18n";
import { Fingerprint, RefreshCw, ShieldCheck, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { safeReturnPath } from "@/shared/safe-return-path.mjs";
import { MockEIDApprove } from "@/shared/mock-eid-approve";
import { eidAppHref, openEidApp } from "@/shared/eid-app";

// Fetched when a QR code is actually drawn, which is after the visitor has
// chosen to sign in with their phone. Imported at the top it was 15 KB over the
// wire on the landing page — this component is in the hero (src/features/landing/
// Hero.tsx), so every visitor paid for a picture almost none of them ask for.
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), {
  ssr: false,
});

type Method = "id" | "qr";
type Phase = "idle" | "starting" | "waiting" | "expired" | "refused" | "error" | "success";
// expires_at is absent for push sessions: e-ID reports no deadline for them, and
// the API no longer invents one.
// device_link_url is what the QR code draws; device_link is what this phone
// opens. Both are the CA's https device link — the e-ID app where the OS hands
// it over, the CA's /dl page otherwise. Legacy: one static link for both.
// v3 (qr_refresh): device_link_url is the first frame of a QR code redrawn
// every second (QR_REFRESH), device_link the Web2App link, present only when
// the start sent a callback.
type Start = {
  session_id: string;
  device_link_url?: string;
  device_link?: string;
  qr_refresh?: boolean;
  verification_code: string;
  expires_at?: string;
  mock?: boolean;
};

// The API holds every /auth/eid/poll open for up to 25s and answers the moment
// the citizen approves, so this gap is the only stretch nobody watches: keep it
// short — at 25s per check it costs nothing, and it is pure delay to sign-in.
const GAP = 400;
// A dropped long-poll is ordinary on a mobile network, so a session survives
// a few in a row before the citizen is told the sign-in failed.
const TOLERATED_FAILURES = 3;
// Backstop, not a deadline (e-ID says EXPIRED): only stops a card polling forever. Well beyond
// any real session — one was still RUNNING after nine minutes; tighter abandons approvals.
const BACKSTOP = 15 * 60_000;
// A v3 QR code carries elapsedSeconds and an authCode over it, taken only while
// fresh (DEVICE_LINK_V3.md §6.5): fetched again every second, never computed
// here — the key never leaves the API.
const QR_REFRESH = 1000;

// iPadOS Safari asks for the desktop site and says "Macintosh"; a Mac has no
// touch points, an iPad has five.
function iOSLike(ua: string, touchPoints = 0) {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}
// Only a phone holds the e-ID app: a tablet (an iPad, or Android without
// "Mobile") is a second screen and gets the QR code like a desktop.
function phoneUA(ua: string) {
  return /iPhone|iPod/i.test(ua) || /Android.*Mobile/i.test(ua);
}
function mobile() {
  return typeof navigator !== "undefined" && phoneUA(navigator.userAgent);
}
// Аль browser-ээс эхэлснийг e-ID апп руу дамжуулна — approve хийсний дараа ЯГ ТЭР browser руу
// буцна. Үгүй бол апп системийн default browser-ыг нээж (iOS дээр ихэвчлэн Safari), иргэн
// нэвтэрч эхэлсэн цонхоо алддаг. iOS: browser-ийн scheme/token; Android: package. Танихгүй
// browser (ж Brave — UA нь ялгарахгүй) → hint байхгүй → default. Зөвшөөрөх жагсаалт апп талд:
// жагсаалтад байхгүй утгыг апп үл тоож default browser-оор нээдэг тул энд зөвхөн аппын
// мэддэг утгууд (rp-eidmongolia-demo src/lib/sameDeviceReturn.ts-тэй ижил).
// Firefox Focus нь UA-даа `FxiOS/`-ийг л явуулдаг (Focus token-гүй) тул `firefox` авна; Yandex-ийн
// open-url хэлбэр баталгаажаагүй тул hint-гүй — Safari руу буцах нь найдвартай.
const IOS_BROWSERS: Array<[RegExp, string]> = [
  [/CriOS/i, "googlechromes"],
  [/EdgiOS/i, "microsoft-edge-https"],
  [/FxiOS/i, "firefox"],
  [/OPT\//i, "touch-https"],
  [/OPiOS|OPR\//i, "opera-https"],
  [/DuckDuckGo/i, "ddgQuickLink"],
];
// "Chrome/" хамгийн сүүлд: Chromium суурьтай бүх browser (Edge, Opera, Samsung, Yandex…) UA-даа
// түүнийг агуулдаг тул эхэнд шалгавал бүгд Chrome болж таарна. Opera Mini-ийн UA-д "OPR/" бас
// байдаг тул түрүүлж шалгана. Android Focus нь Focus token явуулдаггүй тул Firefox болж таарна.
const ANDROID_BROWSERS: Array<[RegExp, string]> = [
  [/EdgA\//i, "com.microsoft.emmx"],
  [/Opera Mini/i, "com.opera.mini.native"],
  [/OPR\//i, "com.opera.browser"],
  [/SamsungBrowser\//i, "com.sec.android.app.sbrowser"],
  [/YaBrowser\//i, "com.yandex.browser"],
  [/DuckDuckGo\//i, "com.duckduckgo.mobile.android"],
  [/Vivaldi\//i, "com.vivaldi.browser"],
  [/Whale\//i, "com.naver.whale"],
  [/UCBrowser\//i, "com.UCMobile.intl"],
  [/Firefox\//i, "org.mozilla.firefox"],
  [/Chrome\//i, "com.android.chrome"],
];
// Android-ийн апп доторх browser (Facebook, Messenger, Instagram-ийн WebView) UA-даа "Chrome/"-г
// агуулдаг тул дээрх хүснэгтээр Chrome болж таардаг — e-ID апп Chrome руу буцаж, тэнд session ч
// cookie ч байхгүй. Буцах browser нь WebView өөрөө тул hint огт өгөхгүй (default browser),
// харин иргэнд browser-оор нээхийг санал болгоно. Эхэлсэн WebView tab poll-оо үргэлжлүүлсээр
// тул апп руугаа буцвал нэвтрэлт дуусна.
export function inAppBrowser(ua: string) {
  return /; wv\)|FBAN|FBAV|FB_IAB|Instagram/i.test(ua);
}
export function browserHint(ua: string, touchPoints = 0) {
  if (inAppBrowser(ua)) return "";
  const table = iOSLike(ua, touchPoints) ? IOS_BROWSERS : /Android/i.test(ua) ? ANDROID_BROWSERS : [];
  const hit = table.find(([re]) => re.test(ua));
  return hit ? `?${table === IOS_BROWSERS ? "retScheme" : "retPkg"}=${encodeURIComponent(hit[1])}` : "";
}
function callbackURL() {
  return typeof window === "undefined"
    ? ""
    : `${window.location.origin}/auth/eid/callback${browserHint(navigator.userAgent, navigator.maxTouchPoints)}`;
}
// Регистрийн дугаар (2 үсэг + 8 орон) эсвэл иргэний бүртгэлийн дугаар — хоёулаа энэ талбараар
// орно, тиймээс хэлбэрийн pattern тавихгүй; зөвхөн дээд хязгаар.
const REG_INPUT_MAX = 20;
function deadlineOf(start: Start) {
  const at = Date.parse(start.expires_at ?? "");
  return Number.isNaN(at) ? Date.now() + BACKSTOP : at;
}
function hasDeadline(start: Start) {
  return !Number.isNaN(Date.parse(start.expires_at ?? ""));
}
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * `variant="signin"` нь картын чимэглэлээ орхино — толгой ба хөл нь эргэн тойрны
 * signin-card дээр аль хэдийн байгаа тул давхарлах нь утгагүй. Логик нь адилхан:
 * зөвхөн юу зурагдах нь өөр.
 */
/**
 * `link` нь гурав дахь горим.
 *
 * Нэвтрэх (`binding` хоосон), парклагдсан таних тэмдгийг батлах (`binding`),
 * ба **аль хэдийн нэвтэрсэн данс дээрээ e-ID нэмэх** (`link`). Гуравт нь
 * эхлүүлэх алхам нь ижил — e-ID-ийн session эхлүүлэх нь юу ч нотлохгүй —
 * зөвхөн дуусгах нь өөр: хариу нь session-ий эзэнд бичигдэнэ, шинэ session
 * нээхгүй. Тиймээс энд ялгаа нь ганц мөр, нэг бүрэн component биш.
 */
/**
 * `flow` нь дөрөв дэх горим: эхлүүлэх, дуусгах хоёр дуудлагыг гаднаас өгнө.
 * Операторын консол үүгээр ирдэг — түүний API өөр хаяг дээр (/api/platform),
 * харин QR зурах, poll хийх, дуусахад юу болохыг мэдэх логик нь ижил.
 * QR л байна: консол бол ширээний дэлгэц, регистрээр push илгээх хэрэггүй.
 * Дуусахад `onLinked` дуудагдана, хуудас солигдохгүй.
 */
/**
 * `start` гадаад горимд (консол) утсан дээр `phone`-той дуудагдана: API v3
 * холбоосын үед буцах хаяг илгээж, «аппаар нээх» товч гарна. `kind` нь
 * /cp/eid/callback аль дуусгалтыг асуухыг хэлнэ (src/features/auth/eid-session.ts).
 */
export type EIDFlow = {
  start: (phone?: { browser: string }) => Promise<Start>;
  finish: (sessionID: string, signal: AbortSignal) => Promise<{ state: string }>;
  qr?: (sessionID: string, signal: AbortSignal) => Promise<{ device_link_url: string }>;
  kind?: "cp-signin" | "cp-link";
  approve?: (sessionID: string) => Promise<unknown>; // the mock rail's «Dev нэвтрэх», where not the core API's
};
export default function EIDLogin({
  next = "/account/profile",
  compact = false,
  variant = "card",
  binding,
  link = false,
  onLinked,
  flow,
}: {
  next?: string;
  compact?: boolean;
  variant?: "card" | "signin";
  binding?: string;
  link?: boolean;
  onLinked?: () => void;
  flow?: EIDFlow;
}) {
  const { t } = useI18n();
  const returnTo = safeReturnPath(next);
  const qrOnly = !!flow;
  const [method, setMethod] = useState<Method>(qrOnly ? "qr" : "id"),
    [phase, setPhase] = useState<Phase>("idle"),
    [nationalId, setNationalId] = useState(""),
    [start, setStart] = useState<Start | null>(null),
    [error, setError] = useState(""),
    [left, setLeft] = useState(0);
  // Each attempt takes a ticket. Anything asynchronous compares its ticket
  // before touching state, so a cancelled or superseded attempt cannot revive
  // the card once the citizen has moved on.
  const ticket = useRef(0),
    inflight = useRef<AbortController | null>(null);
  const stop = useCallback(() => {
    ticket.current++;
    inflight.current?.abort();
    inflight.current = null;
  }, []);

  /* One check at a time. Polling on an interval instead stacked long-polls —
     ten of them within the first 25s — until the browser ran out of
     connections to the host and the page stopped responding altogether. */
  const watch = useCallback(
    async (data: Start) => {
      stop();
      const mine = ticket.current,
        deadline = deadlineOf(data);
      let failures = 0;
      setStart(data);
      setPhase("waiting");
      while (ticket.current === mine) {
        if (Date.now() >= deadline) {
          setPhase("expired");
          return;
        }
        const control = new AbortController();
        inflight.current = control;
        try {
          const res = flow
            ? await flow.finish(data.session_id, control.signal)
            : link
              ? await api.linkEID(data.session_id, control.signal)
              : binding
                ? await api.bindingEIDPoll(binding, data.session_id, control.signal)
                : await api.pollEID(data.session_id, control.signal);
          if (ticket.current !== mine) return;
          failures = 0;
          // Холбох горимд хуудас солигдохгүй: хүн профайл дээрээ байсаар,
          // жагсаалт нь шинэчлэгдэнэ. Нэвтрэх горимд эсрэгээрээ — session
          // үүссэн тул тэр хүн хаа нэгтээ очих ёстой.
          if (res.state === "COMPLETE") {
            ticket.current++;
            setPhase("success");
            if (link || flow) onLinked?.();
            else window.location.assign(returnTo);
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
        } catch (err) {
          const e = err as { status?: number; message?: string; code?: string } | null;
          if (ticket.current !== mine) return;
          // The platform said no to this person (private platform, full
          // organisation): its words, at once — asking again cannot change it.
          if (e?.status === 403 && e.code === "SIGN_IN_REFUSED") {
            setError(e.message || t("auth.message.error_link"));
            setPhase("error");
            return;
          }
          // A plain sign-in answered 403: on a phone the tab the e-ID app opened
          // (/auth/eid/callback) can spend the session before this one does,
          // which clears the note that ties it to this browser. The browser is
          // signed in all the same — go where a sign-in goes.
          if (e?.status === 403 && !link && !flow) {
            let signedIn = false;
            try {
              await api.getMe();
              signedIn = true;
            } catch {
              /* not signed in: count it below */
            }
            if (ticket.current !== mine) return;
            if (signedIn) {
              ticket.current++;
              setPhase("success");
              window.location.assign(returnTo);
              return;
            }
          }
          if (++failures > TOLERATED_FAILURES) {
            setError(describeCode(err, t) || e?.message || t("auth.message.error_link"));
            setPhase("error");
            return;
          }
        }
        await sleep(GAP);
      }
    },
    [binding, flow, link, onLinked, returnTo, stop, t],
  );

  const begin = useCallback(
    async (selected: Method) => {
      stop();
      const mine = ticket.current;
      setError("");
      setStart(null);
      setPhase("starting");
      try {
        const phone = mobile(),
          cb = phone ? callbackURL() : "";
        // A binding, a profile link and the console send the phone's return
        // with their QR start too: under v3 device links the CA issues the
        // same-device link only for a session that has one (the API ignores it
        // under legacy links). A push needs none — the CA delivers it.
        const data = flow
          ? await flow.start(phone ? { browser: browserHint(navigator.userAgent, navigator.maxTouchPoints).slice(1) } : undefined)
          : binding
            ? selected === "qr"
              ? await api.bindingEIDStart(binding, undefined, cb || undefined)
              : await api.bindingEIDStart(binding, nationalId.trim().toUpperCase())
            : link
              ? selected === "qr"
                ? await api.startLinkEID(undefined, cb || undefined)
                : await api.startLinkEID(nationalId.trim().toUpperCase())
              : selected === "qr"
                ? await api.startEID(cb)
                : await api.startEIDByNationalID(nationalId.trim().toUpperCase(), cb);
        if (ticket.current !== mine) return;
        // Note the session this browser started, so /auth/eid/callback refuses
        // to finish one it did not — and where it was headed, so the tab the
        // e-ID app opens can go there too (src/features/auth/eid-session.ts).
        // A link and the console stay on the screen they started from, so that
        // is where the return page goes back to; a binding's token goes with
        // the note, because its finish names it.
        const here = `${window.location.pathname}${window.location.search}`;
        try {
          writeEIDSession(
            data.session_id,
            flow || link ? here : returnTo,
            flow ? (flow.kind ?? "cp-signin") : link ? "link" : binding ? "bind" : "signin",
            binding,
          );
        } catch {
          /* storage blocked: the callback then declines, this tab still completes */
        }
        // On the phone that holds the e-ID app, a sign-in hands the session to it
        // straight away: the CA's https link (eidrp.SameDeviceLink), which opens
        // the app where the OS allows and the CA's /dl page otherwise — never the
        // app's own scheme, which fails without a word when the app is missing.
        // Here, after the one await above and nothing else: iOS keeps the tap
        // that started this for one async hop, and a Universal Link opened
        // without it goes to the /dl page instead of the app. Only a sign-in:
        // it is the one that sent a callback, so the app brings the browser
        // back. The other modes, and the console that starts on mount with no
        // tap at all, draw the same link as a button below.
        if (selected === "qr" && !flow && !link && !binding && data.device_link && mobile()) openEidApp(data.device_link);
        void watch(data);
      } catch (err) {
        if (ticket.current !== mine) return;
        // A known code is said in the reader's language; otherwise the API's
        // sentence, which here is meant for the person (e-ID's own refusal).
        setError(describeCode(err, t) || (err as { message?: string } | null)?.message || t("auth.message.error_service"));
        setPhase("error");
      }
    },
    [binding, flow, link, nationalId, returnTo, stop, t, watch],
  );

  // QR-only callers have no tab to press: the code is drawn as
  // soon as the card is mounted, and the attempt is stopped when it unmounts.
  // `begin` is read through a ref so a re-render never starts a second
  // session; a remount (React's dev double mount included) starts afresh
  // rather than waiting on the attempt its unmount cancelled.
  const beginRef = useRef(begin);
  useEffect(() => {
    beginRef.current = begin;
  }, [begin]);
  useEffect(() => {
    if (!qrOnly) return;
    void beginRef.current("qr");
    return () => stop();
  }, [qrOnly, stop]);

  /* Runs down the backstop, and shows it only when e-ID actually gave a deadline
     to run down. A countdown the API made up is worse than none: it hurried the
     citizen and then cut the session off while e-ID was still waiting on them. */
  useEffect(() => {
    if (phase !== "waiting" || !start) return;
    const deadline = deadlineOf(start);
    const tick = () => {
      const secs = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(secs);
      if (secs === 0) {
        stop();
        setPhase("expired");
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [phase, start, stop]);

  useEffect(
    () => () => {
      stop();
    },
    [stop],
  );
  const cancel = () => {
    stop();
    setPhase("idle");
    setStart(null);
    setError("");
  };
  const switchMethod = (value: Method) => {
    stop();
    setMethod(value);
    setPhase("idle");
    setStart(null);
    setError("");
    if (value === "qr") void begin("qr");
  };
  const pending = phase === "starting" || phase === "waiting";
  // A cancelled QR-only card has no tab to press again, so it offers retry.
  const terminal = phase === "error" || phase === "expired" || phase === "refused" || (qrOnly && phase === "idle");
  const bare = variant === "signin";
  // Read after mount: the server render has no user agent to read.
  const [inApp, setInApp] = useState(false),
    [phone, setPhone] = useState(false);
  useEffect(() => {
    if (!mobile()) return;
    setPhone(true);
    if (inAppBrowser(navigator.userAgent)) setInApp(true);
  }, []);
  // On a phone the QR code would have to be scanned by the phone showing it,
  // so the same-device link takes its place: always a button the citizen can
  // press, and for a sign-in also the way back if the automatic hand-over
  // above did not open the app.
  const handoff = method === "qr" && phone && !!start?.device_link;
  // The v3 QR frame on screen. Redrawn while the card waits and the page is
  // visible; a failed redraw keeps the last frame (the CA allows a few
  // seconds) and the next second tries again — a 404 included, which is also
  // what the other colour answers mid-deploy. A 403 means the flow is gone
  // (finished in another tab), and nothing will redraw it.
  const [qrFrame, setQRFrame] = useState<{ id: string; url: string } | null>(null);
  const refreshQR = phase === "waiting" && method === "qr" && !handoff && !!start?.qr_refresh;
  const sessionForQR = start?.session_id ?? "";
  useEffect(() => {
    if (!refreshQR || !sessionForQR) return;
    let busy = false,
      done = false;
    const control = new AbortController();
    const tick = async () => {
      if (busy || done || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const res = flow?.qr
          ? await flow.qr(sessionForQR, control.signal)
          : flow
            ? null
            : await api.refreshEIDQR(sessionForQR, link, control.signal);
        if (!done && res?.device_link_url) setQRFrame({ id: sessionForQR, url: res.device_link_url });
      } catch (err) {
        if ((err as { status?: number } | null)?.status === 403) done = true;
      } finally {
        busy = false;
      }
    };
    const id = setInterval(() => {
      void tick();
    }, QR_REFRESH);
    return () => {
      done = true;
      clearInterval(id);
      control.abort();
    };
  }, [refreshQR, sessionForQR, flow, link]);
  return (
    <div className={`eid-login ${compact ? "eid-login--compact" : ""} ${bare ? "eid-login--bare" : ""}`} aria-live="polite">
      {!bare && (
        <header className="eid-login__head">
          <span>
            <Fingerprint />
          </span>
          <div>
            <h2>{t("auth.eid.title")}</h2>
            <p>{t("auth.eid.subtitle")}</p>
          </div>
        </header>
      )}
      {/* The two ways in, as the design system's segmented tabs: a recessed
        track with the chosen segment raised — what the .eid-tabs rules drew. */}
      {!qrOnly && (
        <Tabs value={method} onValueChange={(value) => switchMethod(value as Method)} className="mb-5">
          <TabsList variant="pills" className="flex w-full">
            <TabsTrigger value="id" className="flex-1">
              {t("auth.eid.tab_id")}
            </TabsTrigger>
            <TabsTrigger value="qr" className="flex-1">
              {t("auth.eid.tab_qr")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      {inApp && !qrOnly && <p className="eid-alert">{t("auth.eid.in_app_hint")}</p>}
      {error && <p className="eid-alert eid-alert--error">{error}</p>}
      {phase === "expired" && <p className="eid-alert">{t("auth.message.expired")}</p>}
      {phase === "refused" && <p className="eid-alert eid-alert--error">{t("auth.message.refused")}</p>}
      {method === "id" && !pending && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void begin("id");
          }}
        >
          <label htmlFor="eid-rd">{t("auth.eid.reg_number")}</label>
          <input
            id="eid-rd"
            value={nationalId}
            onChange={(e) => setNationalId(e.target.value.toUpperCase())}
            placeholder={t("auth.eid.reg_number_placeholder")}
            autoComplete="off"
            required
            minLength={8}
            maxLength={REG_INPUT_MAX}
          />
          <Button type="submit" size="xl" className="mt-1 w-full" leadingIcon={<Smartphone />}>
            {t("auth.eid.send_request")}
          </Button>
        </form>
      )}
      {phase === "starting" && (
        <div className="eid-status">
          <RefreshCw className="animate-spin" /> {t("auth.message.starting")}
        </div>
      )}
      {phase === "waiting" && start && (
        <div className="eid-wait">
          {handoff ? (
            <Button asChild size="xl" className="mb-3 w-full">
              <a href={eidAppHref(start.device_link!)}>
                <Smartphone /> {t("web.eid.open_app")}
              </a>
            </Button>
          ) : (
            method === "qr" &&
            start.device_link_url && (
              <div className="eid-qr">
                <QRCodeSVG
                  value={qrFrame?.id === start.session_id ? qrFrame.url : start.device_link_url}
                  size={compact ? 154 : 190}
                  level="M"
                />
              </div>
            )
          )}
          <p>{t(handoff ? "web.eid.open_app_hint" : method === "qr" ? "auth.message.scan_qr" : "auth.message.sent_push")}</p>
          <small>{t("auth.eid.verification_code")}</small>
          <strong>{start.verification_code}</strong>
          <span>
            <ShieldCheck /> {t("auth.eid.confirm_hint")}
          </span>
          {hasDeadline(start) && <span className="eid-countdown">{t("auth.message.expires_in", { time: clock(left) })}</span>}
          <MockEIDApprove session={start} approve={flow?.approve} />
        </div>
      )}
      {pending && (
        <Button variant="outline" className="mt-4 w-full text-muted" leadingIcon={<X />} onClick={cancel}>
          {t("auth.action.cancel")}
        </Button>
      )}
      {phase === "success" && <p className="eid-alert eid-alert--success">{t("auth.message.success")}</p>}
      {terminal && (
        <Button variant="outline" className="w-full" leadingIcon={<RefreshCw />} onClick={() => void begin(method)}>
          {t("auth.action.retry")}
        </Button>
      )}
      {!bare && (
        <footer>
          <ShieldCheck /> {t("auth.eid.footer")}
        </footer>
      )}
    </div>
  );
}
