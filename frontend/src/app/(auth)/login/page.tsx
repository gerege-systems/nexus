"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import EIDWidget from "@/features/auth/eid-widget";
import MockLogin from "@/features/auth/mock-login";
import { SignInAsker, SignInFrame, SignInHeading } from "@/features/auth/sign-in-frame";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import { describeError, errorStatus } from "@/shared/api/error";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import type { TranslationKey } from "@/shared/i18n";
import { KeyRound, Lock, ShieldCheck, TicketCheck, UserPlus, UserRound } from "lucide-react";
import { Alert, Button, Input, Separator } from "@gerege-systems/ui";
import { GoogleMark, SocialMark } from "@/shell/provider-mark";
import { getPasskey, passkeyCancelled, passkeysSupported } from "@/features/auth/passkey";
import { safeReturnPath } from "@/shared/safe-return-path.mjs";
import { handCode } from "@/features/auth/redeem-code";
import { PASSWORD_MAX_LENGTH } from "@/features/profile/password-dialog";

// The login field takes a username (at most 32, migration 00122) or an e-mail
// address — registry.users.email is varchar(320) — so the e-mail bounds it.
const LOGIN_MAX = 320;

/** Серверийн богино кодыг хүн уншихаар мессеж болгоно. Танихгүй кодыг — жишээ
    нь провайдерийн өөрийнх нь илгээсэн ер бусын алдааг — ерөнхий мэдэгдэл
    авна: код нь бүртгэлд үлддэг, дэлгэц дээр гарах ёсгүй. */
const SSO_ERRORS: Record<string, TranslationKey> = {
  no_account: "auth.sso.error_no_account",
  binding_failed: "auth.sso.error_binding",
  provider_unreachable: "auth.sso.error_unreachable",
  stale_request: "auth.sso.error_stale",
  access_denied: "auth.sso.error_denied",
  email_unverified: "auth.sso.error_email_unverified",
  domain_not_allowed: "auth.sso.error_domain_not_allowed",
};

/** Google-ийн албан ёсны дөрвөн өнгийн "G". */

/**
 * Талбарууд ХООСОН эхэлнэ.
 *
 * Энэ хоёр нь `useState("admin@example.com")` ба `useState("Password123!")`
 * гэж бөглөгдсөн байсан бөгөөд хоёр зүйл буруу байв.
 *
 * Нэг нь харагдах байдал: тэдгээр нь placeholder мэт харагддаг ч жинхэнэ утга
 * тул хүн бичиж эхлэхэд арилдаггүй, шинэ текст нь ард нь наалдаж хоёр дахин
 * бичигдсэн мэт болно. Placeholder бол саарал бичээс биш, **утгагүй** талбарын
 * шинж — тиймээс жинхэнэ placeholder болов.
 *
 * Хоёр дахь нь илүү чухал: нийтэд нээлттэй нэвтрэх дэлгэц бүр зочин болгонд
 * ажиллаж магадгүй админы нэр, нууц үгийн таамгийг бэлэн бичээд өгч байсан.
 * Демо суулгацад тохирох байсан ч бүх суулгацад тохирохгүй, мөн демо гэдгийг
 * энэ дэлгэц мэдэх ч аргагүй.
 */
export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const home = useBrand().homeUrl || "/account/dashboard";
  const [next, setNext] = useState(home),
    [login, setLogin] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [challenge, setChallenge] = useState(""),
    [code, setCode] = useState("");
  // undefined = хараахан асуугаагүй. Энэ ялгаа чухал: асуухаас өмнө eID
  // хэлбэрийг зурчихвал холбоосон суулгац дээр хүн энд нэвтэрч болно гэж
  // хэсэг хугацаанд итгэж, дараа нь өөр рүү шилжсэн нь будлиантай.
  const [sso, setSSO] = useState<
    | {
        enabled: boolean;
        provider_name?: string;
        start_url?: string;
        callback_host?: string;
        local_login: boolean;
        google?: { enabled: boolean; start_url?: string };
        social?: { key: string; name: string; start_url: string; peer?: string }[];
        access_mode?: "public" | "private";
        eid_login?: boolean;
        username_login?: boolean;
        passkey_login?: boolean;
        mock_login?: boolean;
        launched?: boolean;
      }
    | undefined
  >();
  // Хэн асууж байна. Зөвхөн authorization хүсэлтээс ирсэн үед л утгатай, ба
  // нэрийг нь серверээс асууна — `next` дотор ирсэн client_id-г л ашиглаж,
  // дэлгэц дээр гарах нэрийг хаяг тодорхойлохыг зөвшөөрөхгүй.
  const [asker, setAsker] = useState<{ client_name: string } | null>(null);

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("next");
    setNext(safeReturnPath(requested, home));
    const failed = new URLSearchParams(location.search).get("sso_error");
    if (failed) setError(t(SSO_ERRORS[failed] || "auth.sso.error_generic"));
    // Алдаагаа өөрөө барина: тохиргоо ирэхгүй бол энэ суулгац өөрөө нэвтрүүлдэг
    // гэж үзнэ — эс бөгөөс API-гийн түр саатал нэвтрэх дэлгэцийг хоослоно.
    void api
      .ssoConfig()
      .then((c) => setSSO(c.callback_host && c.callback_host !== location.hostname ? { ...c, enabled: false, local_login: true } : c))
      .catch(() => setSSO({ enabled: false, local_login: true, google: { enabled: false } }));
  }, [t]);

  useEffect(() => {
    if (!next.startsWith("/oauth2/auth")) return;
    const clientID = new URLSearchParams(next.slice(next.indexOf("?") + 1)).get("client_id");
    if (!clientID) return;
    // Танихгүй client бол чимээгүй өнгөрнө: нэвтрэх дэлгэц ажилласаар байх ёстой
    // ба буруу client_id-г /oauth2/auth өөрөө татгалзана.
    void api
      .oauthClientInfo(clientID)
      .then(setAsker)
      .catch(() => {});
  }, [next]);

  // Провайдер руу шилжих нь энэ дэлгэцийн ажил дуусгах цэг: цаашид энд юу ч
  // асуухгүй тул нэмэлт товч харуулахгүйгээр шууд илгээнэ.
  // Not open yet: the console has not launched the site, and every way in would be refused.
  useEffect(() => {
    if (sso?.launched === false) router.replace("/opening");
  }, [sso, router]);
  useEffect(() => {
    if (sso?.enabled && !sso.local_login && sso.start_url && !error)
      window.location.assign(`${sso.start_url}?next=${encodeURIComponent(next)}`);
  }, [sso, next, error]);
  function startSSO() {
    if (sso?.start_url) window.location.assign(`${sso.start_url}?next=${encodeURIComponent(next)}`);
  }
  function startGoogle() {
    if (sso?.google?.start_url) window.location.assign(`${sso.google.start_url}?next=${encodeURIComponent(next)}`);
  }
  function startSocial(url: string) {
    window.location.assign(`${url}?next=${encodeURIComponent(next)}`);
  }
  // resetAccess before the push: router.push is a client-side navigation, so
  // whatever the previous session left cached would answer for this one.
  // /oauth2/* belongs to the API, not to this Next app, so a client-side
  // push would 404 instead of resuming the authorization request. eID sign-in
  // already navigates for real; this path has to as well.
  function signedIn() {
    resetAccess();
    if (next.startsWith("/oauth2/")) window.location.assign(next);
    else router.push(next);
  }
  async function passwordLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await api.login(login.trim(), password);
      // An account with a second factor gets a challenge, not a session: the
      // same card asks for the code next (backend auth/secondfactor.go).
      if (res.second_factor_required && res.challenge) {
        setChallenge(res.challenge);
        setCode("");
        setPassword("");
        setBusy(false);
        return;
      }
      signedIn();
    } catch (err) {
      setBusy(false);
      // A 401 here is the wrong password, which the sign-in sentence says best;
      // anything else (429, 5xx, the network) is mapped, never the API's raw text.
      setError(errorStatus(err) === 401 ? t("auth.message.error_password") : describeError(err, t, t("auth.message.error_password")));
    }
  }
  // A passkey is a whole sign-in: the device says whose it is, so nothing is
  // typed first (backend auth/passkey.go).
  async function passkeyLogin() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const begun = await api.passkeyLoginBegin();
      await api.passkeyLoginFinish(begun.ceremony, await getPasskey(begun.options));
      signedIn();
    } catch (err) {
      setBusy(false);
      if (!passkeyCancelled(err)) setError(t("auth.message.passkey_failed"));
    }
  }
  const [passkeyOn, setPasskeyOn] = useState(false);
  // The browser can, and the console has not switched it off (auth.passkey_login).
  useEffect(() => setPasskeyOn(passkeysSupported() && sso?.passkey_login !== false), [sso]);
  async function secondFactor(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await api.loginSecondFactor(challenge, code.trim());
      signedIn();
    } catch (err) {
      setBusy(false);
      // An expired or spent challenge goes back to the password; a wrong code
      // stays here for another try.
      if ((err as { code?: string } | null)?.code === "login_challenge_expired") setChallenge("");
      setError(describeError(err, t, t("auth.message.error_password")));
    }
  }

  const federated = sso?.enabled === true;
  const provider = sso?.provider_name || "";
  // Холбоосон, орон нутгийн нэвтрэлтгүй суулгац дээр энэ дэлгэц бол зөвхөн
  // дамжуулах цэг. Алдаа гарсан үед л энд үлдэж, юу болсныг хэлнэ.
  const redirecting = federated && !sso?.local_login && !error;
  const showLocal = !!sso && (!federated || sso.local_login);
  // Which ways in are on. eID unless the console switched it off; the
  // username form only when the console switched it on.
  const usernameOn = sso?.username_login === true;
  const eidOn = sso?.eid_login !== false || !usernameOn;
  const passwordForm = challenge ? (
    <form className="grid gap-3 text-start" onSubmit={secondFactor}>
      <p className="text-sm text-muted">{t("auth.hint.second_factor")}</p>
      <Input
        type="text"
        label={t("auth.field.code")}
        prefix={<Lock aria-hidden="true" />}
        inputMode="text"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="one-time-code"
        maxLength={24}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoFocus
        required
      />
      <Button type="submit" size="lg" loading={busy} className="w-full">
        {t("auth.action.verify")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setChallenge("");
          setError("");
        }}
      >
        {t("auth.action.back")}
      </Button>
    </form>
  ) : (
    <form className="grid gap-3 text-start" onSubmit={passwordLogin}>
      <Input
        type="text"
        label={t("auth.field.login")}
        prefix={<UserRound aria-hidden="true" />}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="username"
        maxLength={LOGIN_MAX}
        value={login}
        onChange={(e) => setLogin(e.target.value)}
        required
      />
      <Input
        type="password"
        label={t("auth.field.password")}
        prefix={<Lock aria-hidden="true" />}
        autoComplete="current-password"
        maxLength={PASSWORD_MAX_LENGTH}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <Button type="submit" size="lg" loading={busy} className="w-full">
        {t("auth.action.sign_in_password")}
      </Button>
      {/* An invitation or a reset arrives as a mailed code with no link back here. */}
    </form>
  );

  return (
    <SignInFrame aside={showLocal && !challenge ? <Newcomer /> : undefined}>
      {/* Хэн асууж байна. Authorization хүсэлтээс ирээгүй бол платформ өөрөө
        асууж байна гэсэн үг — тэр үед ч гэсэн карт нэгэн ижил харагдана. */}
      {asker ? (
        <>
          <SignInAsker name={asker.client_name} note={t("auth.signin.asker_note")} />
          <Separator />
        </>
      ) : (
        <span className="org-faint text-xs font-bold tracking-[0.04em] uppercase">
          {t("auth.frame.card_eyebrow", { brand: t("auth.view.platform_name") })}
        </span>
      )}

      {sso === undefined && <p className="py-6 text-center text-sm text-muted">{t("auth.sso.checking")}</p>}

      {redirecting && <SignInHeading title={t("auth.signin.title")} lede={t("auth.sso.redirecting", { provider })} />}

      {federated && !redirecting && (
        <>
          <SignInHeading title={t("auth.signin.title")} lede={t("auth.sso.card_body", { provider })} />
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <Button size="xl" className="w-full" leadingIcon={<ShieldCheck />} onClick={startSSO}>
            {t("auth.sso.sign_in", { provider })}
          </Button>
        </>
      )}

      {showLocal && (
        <>
          {!federated && (
            <SignInHeading title={t("auth.signin.title")} lede={usernameOn ? t("auth.frame.subtitle") : t("auth.signin.lede")} />
          )}
          {error && !federated && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          {/* The console decides which ways in this card offers (auth.eid_login,
          auth.username_login); the server refuses a switched-off one too.
          The username and password are the card; eID, a passkey and Google
          are buttons under it, the way a passkey always was. eID opens its
          own flow in the card, with a way back. With the username form off,
          eID is the only way in and shows at once. An API that predates the
          settings says nothing, which is eID only. */}
          {usernameOn && passwordForm}
          {/* eID is one button, drawn by the eID login widget (public/eid-login.js):
          pressed, it opens a dialog with the QR code and its verification code
          at once, and a registration number under it. */}
          {eidOn && !usernameOn && <EIDWidget next={next} />}
          {sso?.mock_login && !challenge && <MockLogin onSignedIn={signedIn} />}

          {!challenge && ((usernameOn && eidOn) || passkeyOn || sso?.google?.enabled || !!sso?.social?.length) && (
            <>
              <div className="org-faint flex items-center gap-3 text-xs font-semibold before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
                {t("auth.signin.or")}
              </div>
              {/* eID and a passkey side by side, as the design has them; either alone takes the row. */}
              {((usernameOn && eidOn) || passkeyOn) && (
                <div className={usernameOn && eidOn && passkeyOn ? "grid grid-cols-2 gap-2.5 max-sm:grid-cols-1" : "grid"}>
                  {usernameOn && eidOn && <EIDWidget next={next} options={passkeyOn ? { label: "eID Mongolia" } : undefined} />}
                  {passkeyOn && (
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full"
                      leadingIcon={<KeyRound aria-hidden="true" />}
                      loading={busy}
                      onClick={() => void passkeyLogin()}
                    >
                      {usernameOn && eidOn ? t("auth.frame.passkey") : t("auth.signin.passkey")}
                    </Button>
                  )}
                </div>
              )}
              {/* Google. Сервер тохируулсан үед л гарна: тохируулаагүй байхад
            дарж болох мөртлөө юу ч болдоггүй товч харуулах нь амлалт биш,
            эвдрэл. */}
              {sso?.google?.enabled && (
                <Button variant="outline" size="xl" className="w-full" leadingIcon={<GoogleMark />} onClick={startGoogle}>
                  {t("auth.signin.google")}
                </Button>
              )}
              {/* Apple, Facebook, X, GitHub — Google-ийн дүрмээр: сервер асаалттай,
            түлхүүр нь бүрэн гэж хэлсэн үед л. */}
              {sso?.social?.map((p) => (
                <Button
                  key={p.key}
                  variant="outline"
                  size="xl"
                  className="w-full"
                  leadingIcon={<SocialMark provider={p.key} />}
                  onClick={() => startSocial(p.start_url)}
                >
                  {p.peer ? t("auth.sso.card_title", { provider: p.name }) : t(`auth.signin.${p.key}` as TranslationKey)}
                </Button>
              ))}
            </>
          )}
          {/* An invitation or a reset arrives as a mailed code with no link back here. */}
          {usernameOn && !challenge && <CodeBox />}
        </>
      )}
    </SignInFrame>
  );
}

/** «Урилга эсвэл сэргээх код ирсэн үү?»: the code typed here, spent on the next page (src/features/auth/redeem-code).
 *  On a phone this and «Шинэ хэрэглэгч үү?» are full-width bands, not framed boxes. */
function CodeBox() {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <form
      className="tone-amber mt-2 flex flex-col gap-2.5 rounded-[18px] border border-[var(--tone-line)] bg-[#fff8ec] p-3.5 max-sm:-mx-6 max-sm:rounded-none max-sm:border-0 max-sm:px-6 dark:bg-[var(--tone-soft)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) handCode(code.trim());
        router.push("/login/set-password");
      }}
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[var(--tone-fg)] [&>svg]:size-4">
          <TicketCheck />
        </span>
        <b className="text-sm text-[#7a4700] dark:text-[var(--tone-ink)]">{t("auth.action.have_code")}</b>
      </span>
      <span className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label={t("auth.field.code")}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="one-time-code"
          maxLength={24}
          className="h-10 min-w-0 flex-1 rounded-full border border-[var(--tone-line)] bg-surface px-3.5 font-mono text-sm text-foreground outline-none placeholder:text-[#c9b38a] focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          className="motion-press h-10 shrink-0 rounded-full border border-[var(--tone-line)] bg-surface px-4 text-sm font-bold text-[var(--tone-ink)]"
        >
          {t("auth.frame.enter")}
        </button>
      </span>
    </form>
  );
}

/** «Шинэ хэрэглэгч үү?»: there is no sign-up here — eID and a request to join, or an invitation. */
function Newcomer() {
  const { t } = useI18n();
  return (
    <div className="tone-blue flex items-center gap-3 rounded-[18px] border border-[var(--tone-line)] bg-[#f6f8ff] px-4 py-3.5 max-sm:-mx-6 max-sm:rounded-none max-sm:border-0 max-sm:px-6 dark:bg-[var(--tone-soft)]">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-surface text-[var(--tone-fg)] [&>svg]:size-[18px]"
      >
        <UserPlus />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-sm text-foreground">{t("auth.frame.new_t")}</b>
        <span className="text-xs leading-[1.45] text-subtle">{t("auth.frame.new_d")}</span>
      </span>
    </div>
  );
}
