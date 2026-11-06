"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 5 of the Applications design artboard (landing/Apps.dc.html).
export default function Part5() {
  const t = useT();
  return (
    <>
      <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#fff4e0_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px]">
          <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:#9a5a00]" aria-hidden="true" />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:46px] [height:46px] [border-radius:15px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
              </svg>
            </span>
            <span className="[font-size:11.5px] [font-weight:800] [letter-spacing:0.08em] [color:#9a5a00]">{t("01 · КОНСОЛ")}</span>
          </div>
          <b className="[font-size:19px] [font-weight:800]">{t("Платформын хэмжээнд")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
            {t("Оператор нэг удаа суулгаж, бүх суулгацад үйлчилнэ.")}
          </span>
          <div className="[margin-top:auto] [padding:12px] [border-radius:14px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:8px]">
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#9a5a00] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
                </svg>
              </span>
              {t("Суулгадаг: оператор")}
            </span>
            <span className="[display:flex] [align-items:center] [gap:6px]">
              <span className="[color:#5f6989] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
                </svg>
              </span>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [background:#fff4e0] [padding:3px_8px] [border-radius:6px]">
                {"console_apps"}
              </code>
            </span>
          </div>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_var(--site-tint)_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px]">
          <span
            className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:var(--site-accent)]"
            aria-hidden="true"
          />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:46px] [height:46px] [border-radius:15px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" />
              </svg>
            </span>
            <span className="[font-size:11.5px] [font-weight:800] [letter-spacing:0.08em] [color:var(--site-accent)]">
              {t("02 · БАЙГУУЛЛАГА")}
            </span>
          </div>
          <b className="[font-size:19px] [font-weight:800]">{t("Байгууллага бүрт тусдаа")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
            {t("Админ суулгана. Цэсэнд хэн юу харахыг RBAC шийднэ.")}
          </span>
          <div className="[margin-top:auto] [padding:12px] [border-radius:14px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:8px]">
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:var(--site-accent)] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
                </svg>
              </span>
              {t("Суулгадаг: админ")}
            </span>
            <span className="[display:flex] [align-items:center] [gap:6px]">
              <span className="[color:#5f6989] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
                </svg>
              </span>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
                {"app_installations"}
              </code>
            </span>
          </div>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px]">
          <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:#5b3fc4]" aria-hidden="true" />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:46px] [height:46px] [border-radius:15px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <span className="[font-size:11.5px] [font-weight:800] [letter-spacing:0.08em] [color:#5b3fc4]">{t("03 · ХУВЬ ХҮН")}</span>
          </div>
          <b className="[font-size:19px] [font-weight:800]">{t("Хүн өөртөө")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
            {t("Хувийн апп хүний өөрийн гэрт ажиллаж, аль ч байгууллагаас гадуур ашиглагдана.")}
          </span>
          <div className="[margin-top:auto] [padding:12px] [border-radius:14px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:8px]">
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#5b3fc4] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
                </svg>
              </span>
              {t("Суулгадаг: хүн өөрөө")}
            </span>
            <span className="[display:flex] [align-items:center] [gap:6px]">
              <span className="[color:#5f6989] [display:flex]">
                <svg
                  aria-hidden="true"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
                </svg>
              </span>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
                {"person_app_installations"}
              </code>
            </span>
          </div>
        </div>
      </div>
      <Link
        className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [display:flex] [align-items:center] [gap:14px] [padding:16px_20px] [border-radius:20px] [background:linear-gradient(90deg,_var(--site-tint),_#ffffff_60%)] [border:1px_solid_#dfe6f5] [color:#0f1a4a]"
        href="/subsystems#core"
      >
        <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
          </svg>
        </span>
        <b className="[flex:1] [font-size:15px] [font-weight:800]">{t("Цөмд бэлэн зургаан том чадвар")}</b>
        <span className="[width:34px] [height:34px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#dfe6f5] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-weight:800]">
          {"→"}
        </span>
      </Link>
    </>
  );
}
