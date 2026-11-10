"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 14 of the Home design artboard (landing/Home.dc.html).
export default function Part14() {
  const t = useT();
  return (
    <>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/about#identity"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_#5b3fc422] [box-shadow:0_0_0_22px_#5b3fc40a,_0_0_0_44px_#5b3fc406]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:#5b3fc414] [line-height:1]"
            aria-hidden="true"
          >
            {"01"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
            </svg>
          </span>
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#5b3fc4]">{t("ТАНИЛТ БА ЭРХ")}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">
            {t("Хэн бэ гэдгийг улс, юу хийхийг байгууллага шийднэ")}
          </b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("256 бит")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("12 ц · 90 мин")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"OIDC"}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#5b3fc4]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:#f4f0fe] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/about#security"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_#fdf0ed_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_#b23a2622] [box-shadow:0_0_0_22px_#b23a260a,_0_0_0_44px_#b23a2606]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:#b23a2614] [line-height:1]"
            aria-hidden="true"
          >
            {"02"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#b23a26_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#b23a26_22%,_#ffffff)] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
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
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#b23a26]">{t("АЮУЛГҮЙ БАЙДАЛ")}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">
            {t("Хамгаалалт нэмэлт биш — давхарга бүрт суурилсан")}
          </b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("6 давхарга")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("36 хяналт")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"RLS"}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#b23a26]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:#fdf0ed] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/applications"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_var(--site-tint)_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_13%,_transparent)] [box-shadow:0_0_0_22px_color-mix(in_srgb,_var(--site-accent)_4%,_transparent),_0_0_0_44px_color-mix(in_srgb,_var(--site-accent)_2%,_transparent)]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:color-mix(in_srgb,_var(--site-accent)_8%,_transparent)] [line-height:1]"
            aria-hidden="true"
          >
            {"03"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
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
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:var(--site-accent)]">{"APP STORE"}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">
            {t("Хоосон цөм. Хэрэгтэй апп нь каталогоос ирнэ.")}
          </b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("3 түвшин")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"Ed25519"}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"403"}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:var(--site-accent)]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:var(--site-tint)] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/console"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_#fff4e0_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_#9a5a0022] [box-shadow:0_0_0_22px_#9a5a000a,_0_0_0_44px_#9a5a0006]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:#9a5a0014] [line-height:1]"
            aria-hidden="true"
          >
            {"04"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#9a5a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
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
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#9a5a00]">{t("ОПЕРАТОРЫН КОНСОЛ")}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">
            {t("Суулгацыг удирдах тусдаа ертөнц")}
          </b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("4 үүрэг")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("15 чадвар")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"TOTP"}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#9a5a00]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:#fff4e0] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
    </>
  );
}
