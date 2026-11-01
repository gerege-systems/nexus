"use client";

import Link from "next/link";
import { useI18n } from "@/shared/i18n";

import { useT } from "./t";

// The footer every public page shares (from the landing design).
export default function SiteFooter() {
  const t = useT();
  const { locale, setLocale } = useI18n();
  return (
    <footer className="[position:relative] [overflow:hidden] [margin-top:88px] [padding:56px_20px_0] [background:#ffffff] [border-top:1px_solid_#e6eaf5]">
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:36px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1.25fr)_minmax(0,_0.8fr)_minmax(0,_1.05fr)_minmax(0,_1.1fr)] [gap:40px] [align-items:start]">
          <div className="[max-width:360px] [display:flex] [flex-direction:column] [gap:16px]">
            <Link className="[display:flex] [align-items:center] [gap:10px] [color:#0f1a4a]" href="/">
              {/* eslint-disable-next-line @next/next/no-img-element -- the 3D mark is a small static file */}
              <img src="/brand.webp" width={34} height={34} alt="Gerege Nexus" />
              <b className="[font-size:19px] [font-weight:800] [letter-spacing:-0.02em]">
                {"Gerege "}
                <span className="[color:#1869eb]">{"Nexus"}</span>
              </b>
            </Link>
            <p className="[margin:0] [font-size:14px] [color:#4a5272] [line-height:1.6]">
              {t("Gerege Eco System-ийн хаалттай суурь платформ. Зөвхөн эрх олгосон байгууллага, хэрэглэгчид зориулсан нэгдсэн үйлчилгээ.")}
            </p>
            <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"e-ID Mongolia"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Go"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"PostgreSQL"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Next.js"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Native"}
              </span>
            </div>
            <span className="[align-self:flex-start] [display:inline-flex] [align-items:center] [gap:8px] [padding:7px_12px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700]">
              <span className="[width:8px] [height:8px] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {t("Хаалттай платформ")}
            </span>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("ЦЭС")}
            </b>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/subsystems">
              {t("Үйлчилгээ")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/identity">
              {t("Танилт")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/security">
              {t("Аюулгүй байдал")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/applications">
              {t("Аппууд")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/console">
              {t("Консол")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/developers">
              {t("Хөгжүүлэгчид")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/architecture">
              {t("Архитектур")}
            </Link>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("ХАЯГУУД")}
            </b>
            <a className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]" href="https://nexus.gerege.net/">
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#1869eb]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{"Gerege Nexus"}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"nexus.gerege.net"}
                </span>
              </span>
            </a>
            <a
              className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]"
              href="https://admin.nexus.gerege.net/"
            >
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#9a5a00]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{t("Операторын консол")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"admin.nexus.gerege.net"}
                </span>
              </span>
            </a>
            <a
              className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]"
              href="https://reports.nexus.gerege.net/"
            >
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#5b3fc4]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{t("Дата агуулах")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"reports.nexus.gerege.net"}
                </span>
              </span>
            </a>
            <a
              className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]"
              href="https://backups.nexus.gerege.net/"
            >
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#0b7a6b]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{t("Нөөцлөлт")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"backups.nexus.gerege.net"}
                </span>
              </span>
            </a>
            <a
              className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]"
              href="https://monitoring.nexus.gerege.net/"
            >
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#b23a26]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{t("Хяналт")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"monitoring.nexus.gerege.net"}
                </span>
              </span>
            </a>
            <a
              className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]"
              href="https://docs.nexus.gerege.net/"
            >
              <span
                className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%] [background:#2b3664]"
                aria-hidden="true"
              />
              <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                <b className="[font-size:13.5px] [font-weight:700]">{t("Баримт бичиг")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                  {"docs.nexus.gerege.net"}
                </span>
              </span>
            </a>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("НӨӨЦ")}
            </b>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/login">
              {t("Нэвтрэх")}
            </Link>
            <a className="lp-flink [font-size:14px] [color:#2b3664]" href="https://docs.nexus.gerege.net/">
              {t("Баримт бичиг")}
            </a>
            <a className="lp-flink [font-size:14px] [color:#2b3664]" href="https://eidmongolia.mn/">
              {"e-ID Mongolia"}
            </a>
            <div className="[margin-top:6px] [padding:16px] [border-radius:18px] [background:#fff4e0] [border:1px_solid_#fbe3b8] [display:flex] [flex-direction:column] [gap:6px]">
              <b className="[display:flex] [align-items:center] [gap:8px] [font-size:14px] [color:#0f1a4a]">
                <span className="[color:#9a5a00] [display:flex]">
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                {t("Эмзэг байдал олсон уу?")}
              </b>
              <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">
                {t("Нийтийн issue-д биш, хувийн журмаар мэдээлнэ үү.")}
              </span>
              <a
                className="[font-family:var(--font-landing-mono)] [font-size:12.5px] [font-weight:600] [color:#9a5a00]"
                href="mailto:security@gerege.mn"
              >
                {"security@gerege.mn →"}
              </a>
            </div>
          </div>
        </div>
        <div className="[padding:20px_0] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [gap:12px] [flex-wrap:wrap] [font-size:12.5px] [color:#5f6989]">
          <span>{t("© 2026 Gerege Systems LLC · Gerege Nexus · Gerege Eco System · Хаалттай платформ")}</span>
          <span
            className="[display:flex] [padding:3px] [border-radius:10px] [background:#f5f7fc] [border:1px_solid_#e6eaf5]"
            role="group"
            aria-label={t("Хэл")}
          >
            {(
              [
                ["mn", "MN Монгол"],
                ["en", "EN English"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLocale(k)}
                aria-pressed={(locale === "mn") === (k === "mn")}
                className={
                  (locale === "mn") === (k === "mn")
                    ? "[padding:4px_10px] [border:0] [border-radius:8px] [font:inherit] [cursor:pointer] [background:#ffffff] [color:#1869eb] [font-weight:700] [box-shadow:0_1px_2px_rgba(15,26,74,0.08)]"
                    : "[padding:4px_10px] [border:0] [border-radius:8px] [font:inherit] [cursor:pointer] [background:transparent] [color:inherit]"
                }
              >
                {label}
              </button>
            ))}
          </span>
        </div>
      </div>
      <div
        className="lp-fwater [max-width:1240px] [margin:0_auto] [text-align:center] [font-size:148px] [font-weight:800] [letter-spacing:-0.05em] [line-height:0.8] [white-space:nowrap] [background:linear-gradient(180deg,_#e3e9f8_0%,_rgba(227,233,248,0)_92%)] [-webkit-background-clip:text] [color:transparent] [pointer-events:none] [user-select:none] [padding-top:6px]"
        aria-hidden="true"
        style={{ backgroundClip: "text" }}
      >
        {"GEREGE NEXUS"}
      </div>
    </footer>
  );
}
