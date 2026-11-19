"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 11 of the Home design artboard (landing/Home.dc.html).
export default function Part11() {
  const t = useT();
  return (
    <>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_var(--site-accent)_7%,_#ffffff)_0%,_#ffffff_50%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px_22px_20px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/"
      >
        <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:var(--site-accent)]" aria-hidden="true" />
        <span
          className="[position:absolute] [right:-40px] [top:-40px] [width:140px] [height:140px] [border-radius:50%] [background:var(--site-tint)] [opacity:0.7]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [justify-content:space-between] [align-items:flex-start]">
          <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
            {"/organisation"}
          </code>
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:8px]">
          <b className="[font-size:21px] [font-weight:800] [letter-spacing:-0.02em]">{t("Байгууллагад")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55] [min-height:84px]">
            {t("Ажилтан, эрх, апп, баримтаа нэг газраас. Өгөгдөл тань бусад байгууллагаас хоёр давхар ханаар тусгаарлагдана.")}
          </span>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:9px] [padding:14px] [border-radius:16px] [background:rgba(255,255,255,0.85)] [border:1px_solid_#eceff7]">
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Үүрэгт суурилсан эрх")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Элсэх QR ба урилга")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Апп суулгах, хасах")}
          </span>
        </div>
        <span className="[margin-top:auto] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:var(--site-accent)]">
          {t("Дэлгэрэнгүй")}
          <span
            className="[width:32px] [height:32px] [border-radius:50%] [background:var(--site-tint)] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"→"}
          </span>
        </span>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#5b3fc4_7%,_#ffffff)_0%,_#ffffff_50%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px_22px_20px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/about#identity"
      >
        <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:#5b3fc4]" aria-hidden="true" />
        <span
          className="[position:absolute] [right:-40px] [top:-40px] [width:140px] [height:140px] [border-radius:50%] [background:#f4f0fe] [opacity:0.7]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [justify-content:space-between] [align-items:flex-start]">
          <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
            {"/account"}
          </code>
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:8px]">
          <b className="[font-size:21px] [font-weight:800] [letter-spacing:-0.02em]">{t("Хувь хүнд")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55] [min-height:84px]">
            {t("Нэг нэвтрэлт, олон байгууллага. Танд ирсэн зүйлс, хүсэлтүүд, хувийн аппууд — нэг дор.")}
          </span>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:9px] [padding:14px] [border-radius:16px] [background:rgba(255,255,255,0.85)] [border:1px_solid_#eceff7]">
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#f4f0fe] [color:#5b3fc4] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("e-ID Mongolia-аар нэвтрэх")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#f4f0fe] [color:#5b3fc4] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Байгууллага хооронд шилжих")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#f4f0fe] [color:#5b3fc4] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Хувийн апп суулгах")}
          </span>
        </div>
        <span className="[margin-top:auto] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#5b3fc4]">
          {t("Дэлгэрэнгүй")}
          <span
            className="[width:32px] [height:32px] [border-radius:50%] [background:#f4f0fe] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"→"}
          </span>
        </span>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#0b7a6b_7%,_#ffffff)_0%,_#ffffff_50%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px_22px_20px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/developers"
      >
        <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:#0b7a6b]" aria-hidden="true" />
        <span
          className="[position:absolute] [right:-40px] [top:-40px] [width:140px] [height:140px] [border-radius:50%] [background:#eaf8f4] [opacity:0.7]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [justify-content:space-between] [align-items:flex-start]">
          <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16" />
            </svg>
          </span>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
            {"pkg/nexus"}
          </code>
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:8px]">
          <b className="[font-size:21px] [font-weight:800] [letter-spacing:-0.02em]">{t("Хөгжүүлэгчид")}</b>
          <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55] [min-height:84px]">
            {t("Бизнесийн логикоо бич. Нэвтрэлт, эрх, цэс, миграц, тайлан, AI хэрэгслийг платформоос авна.")}
          </span>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:9px] [padding:14px] [border-radius:16px] [background:rgba(255,255,255,0.85)] [border:1px_solid_#eceff7]">
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#eaf8f4] [color:#0b7a6b] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("Go модулийн SDK")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#eaf8f4] [color:#0b7a6b] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("OIDC клиент ба Mini app")}
          </span>
          <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            <span
              className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#eaf8f4] [color:#0b7a6b] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"✓"}
            </span>
            {t("nexustest тестийн багц")}
          </span>
        </div>
        <span className="[margin-top:auto] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#0b7a6b]">
          {t("Дэлгэрэнгүй")}
          <span
            className="[width:32px] [height:32px] [border-radius:50%] [background:#eaf8f4] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"→"}
          </span>
        </span>
      </Link>
    </>
  );
}
