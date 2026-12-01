"use client";
import { useEffect, useRef, useState } from "react";
import EIDWidget from "@/features/auth/eid-widget";
import { SignInAsker, SignInFrame, SignInHeading } from "@/features/auth/sign-in-frame";
import { api } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { safeReturnPath } from "@/shared/safe-return-path.mjs";

/**
 * Гадны провайдераар анх удаа ирсэн хүнийг e-ID-ээр баталгаажуулах дэлгэц.
 *
 * Хоёр алхам, энэ дараалалтай нь санаатай. Эхлээд юу хаанаас хаашаа дамжихыг
 * үзүүлж зөвшөөрөл авна — утсанд push мэдэгдэл ирсэн хойно тайлбарлах нь
 * оройтсон байна. Дараа нь e-ID. Бүртгэл нь хоёулаа биелсэн хойно үүснэ.
 */
export default function BindPage() {
  const { t } = useI18n();
  const [binding, setBinding] = useState("");
  const [info, setInfo] = useState<{
    provider: string;
    email: string;
    name: string;
    consented: boolean;
    claims: Record<string, unknown>;
    eid_claims: string[];
  } | null>(null);
  const [error, setError] = useState("");
  const [consented, setConsented] = useState(false);
  const [next, setNext] = useState("/account/profile");
  const read = useRef(false);

  useEffect(() => {
    // Once: the reference is taken out of the URL below, so a second run —
    // `t` changes when the dictionary loads — found no ?b= and reported the
    // attempt expired, blanking the reference "agree" sends.
    if (read.current) return;
    read.current = true;
    const params = new URLSearchParams(location.search);
    const b = params.get("b") || "";
    setBinding(b);
    setNext(safeReturnPath(params.get("next")));
    // The binding reference is single-use; it does not belong in history.
    if (b) history.replaceState(null, "", location.pathname);
    if (!b) {
      setError(t("auth.bind.expired"));
      return;
    }
    void api
      .bindingSession(b)
      .then((s) => {
        setInfo(s);
        setConsented(s.consented);
      })
      .catch(() => setError(t("auth.bind.expired")));
  }, [t]);

  async function agree() {
    try {
      await api.bindingConsent(binding);
      setConsented(true);
    } catch (e) {
      setError((e as { message?: string })?.message || t("auth.bind.expired"));
    }
  }

  // Провайдерийн хэлснийг тайлбарлахын оронд шууд үзүүлнэ: хуваалцахыг
  // зөвшөөрч буй хүн тэр зүйлээ харах эрхтэй.
  const shared: [string, string][] = info
    ? (
        [
          [t("base.field.name"), info.name],
          [t("base.field.email"), info.email],
        ] as [string, string][]
      ).filter(([, v]) => v)
    : [];

  return (
    <SignInFrame>
      <SignInAsker
        heading
        name={t("auth.bind.title")}
        note={info ? t("auth.bind.subtitle", { provider: info.provider }) : t("auth.sso.checking")}
      />
      <Separator />

      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}

      {info && !consented && (
        <>
          <section className="rounded-md border border-line bg-surface-2 p-4">
            <h2 className="m-0 mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {t("auth.bind.from_provider", { provider: info.provider })}
            </h2>
            <ul className="m-0 grid list-none gap-2 p-0">
              {shared.map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3 text-sm">
                  <span className="text-muted">{k}</span>
                  <b className="font-semibold">{v}</b>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-md border border-line bg-surface-2 p-4">
            <h2 className="m-0 mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t("auth.bind.from_eid")}</h2>
            <ul className="m-0 grid list-none gap-2 p-0">
              {info.eid_claims.map((c) => (
                <li key={c} className="text-sm text-muted">
                  {c}
                </li>
              ))}
            </ul>
          </section>
          <p className="m-0 text-center text-sm text-muted">{t("auth.bind.consent_body")}</p>
          <Button size="xl" className="w-full" leadingIcon={<ShieldCheck />} onClick={agree}>
            {t("auth.bind.agree")}
          </Button>
        </>
      )}

      {info && consented && (
        <>
          <SignInHeading level={2} title={t("auth.bind.verify_title")} lede={t("auth.bind.verify_lede")} />
          {/* The sign-in page's own e-ID Mongolia button and dialog (public/eid-login.js),
          pointed at the binding's routes: the token rides with every call. */}
          <EIDWidget
            next={next}
            options={{
              startPath: "/auth/bind/eid/start",
              startIdPath: "/auth/bind/eid/start",
              pollPath: "/auth/bind/eid/poll",
              body: { binding },
            }}
          />
        </>
      )}
    </SignInFrame>
  );
}
