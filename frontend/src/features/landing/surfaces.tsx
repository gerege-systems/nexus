"use client";

import type { ReactNode } from "react";

import { Glyph, I, Mark, Tag, useSay } from "@/shared/landing-kit";

/** Where else the platform runs: inside other apps, and as native apps. */
export default function Surfaces() {
  const say = useSay();
  const platforms: [string, ReactNode][] = [
    [
      "macOS",
      <>
        <rect x="2" y="4" width="20" height="13" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </>,
    ],
    [
      "iOS · iPadOS",
      <>
        <rect x="6" y="2" width="12" height="20" rx="2.5" />
        <path d="M11 18h2" />
      </>,
    ],
    [
      "Windows",
      <>
        <rect x="3" y="3" width="8" height="8" />
        <rect x="13" y="3" width="8" height="8" />
        <rect x="3" y="13" width="8" height="8" />
        <rect x="13" y="13" width="8" height="8" />
      </>,
    ],
    [
      "Android",
      <>
        <rect x="5" y="8" width="14" height="12" rx="2" />
        <path d="M8 8a4 4 0 0 1 8 0M9 5 8 3M15 5l1-2M9.5 12h.01M14.5 12h.01" />
      </>,
    ],
  ];
  const bridge = [
    say("Биометр", "Biometrics"),
    say("Мэдэгдэл · badge", "Notifications · badge"),
    say("Хэвлэх", "Printing"),
    say("Файл хадгалах", "Saving files"),
    say("Баримт скан", "Document scanning"),
    say("Түгжих · дахин нэвтрэх", "Lock · sign in again"),
  ];
  return (
    <section className="lx-s lx-s--pair" aria-label={say("Mini app ба native", "Mini apps and native")}>
      <div className="lx-panel2 lx-panel2--flat t-violet">
        <Tag tone="violet" card>
          MINI APP
        </Tag>
        <h2 className="lx-h2 lx-h2--sm">
          {say("Бусдын аппыг дотроо,", "Other apps inside yours,")}
          <br />
          <em>{say("өөрийгөө бусдын дотор", "and yours inside others")}</em>
        </h2>
        <div className="lx-grid2 lx-grid2--keep">
          <div className="lx-frame t-violet">
            <span className="lx-frame__who lx-accent">
              <i />
              {say("Nexus бүрхүүл", "The Nexus shell")}
            </span>
            <span className="lx-frame__slot">
              <Glyph size={22}>
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </Glyph>
              <b>{say("Таны вэб апп", "Your web app")}</b>
            </span>
            <b className="lx-b13">Host</b>
          </div>
          <div className="lx-frame t-sky">
            <span className="lx-frame__who">
              <i />
              {say("Telegram · банк · Nexus", "Telegram · a bank · Nexus")}
            </span>
            <span className="lx-frame__slot">
              <Mark size={22} />
              <b>{say("Nexus дотор нь", "Nexus inside it")}</b>
            </span>
            <b className="lx-b13">Guest</b>
          </div>
        </div>
        <div className="lx-stack lx-stack--10">
          <div className="lx-note t-violet">
            <span className="lx-icon lx-icon--xs lx-icon--soft">
              <Glyph d={I.fingerprint} size={18} />
            </span>
            <span className="lx-body14">
              <b>Host:</b>{" "}
              {say(
                "https апп бүрхүүл дотор frame-ээр нээгдэнэ. SSO client ба scope-оор launch токен авна — хэрэглэгч дахин нэвтрэхгүй.",
                "an https app opens in a frame inside the shell. It gets a launch token through its SSO client and scopes, so nobody signs in twice.",
              )}
            </span>
          </div>
          <div className="lx-note t-sky">
            <span className="lx-icon lx-icon--xs lx-icon--soft">
              <Glyph d={I.shieldTick} size={18} />
            </span>
            <span className="lx-body14">
              <b>Guest:</b>{" "}
              {say(
                "Telegram-ийн initData-г HMAC-аар, OIDC id_token-ийг JWKS-ээр шалгаж нэвтрүүлнэ.",
                "Telegram's initData is checked by HMAC and an OIDC id_token against the JWKS before anyone is let in.",
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="lx-panel2 lx-panel2--flat t-teal">
        <Tag tone="teal" card>
          NATIVE
        </Tag>
        <h2 className="lx-h2 lx-h2--sm">
          {say("Дөрвөн удаа бичсэн апп биш —", "Not an app written four times —")}
          <br />
          <em>{say("дөрвөн удаа савласан нэг апп", "one app, packaged four times")}</em>
        </h2>
        <div className="lx-os">
          {platforms.map(([name, glyph]) => (
            <span key={name}>
              <Glyph size={26} width={1.8}>
                {glyph}
              </Glyph>
              <b className="lx-b13">{name}</b>
            </span>
          ))}
        </div>
        <div className="lx-box lx-box--tight">
          <span className="lx-spread">
            <b className="lx-b14">{say("Нэг bridge гэрээ", "One bridge contract")}</b>
            <span className="lx-chip lx-chip--tiny lx-mono">SHELL_CONTRACT v1.6</span>
          </span>
          <span className="lx-wrap">
            {bridge.map((item) => (
              <span key={item} className="lx-chip">
                {item}
              </span>
            ))}
          </span>
        </div>
        <span className="lx-body14 lx-wrap">
          <i className="lx-dot" />
          {say("Нэг web shell, нэг backend. Linux дээр PWA.", "One web shell, one backend. A PWA on Linux.")}
        </span>
      </div>
    </section>
  );
}
