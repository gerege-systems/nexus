"use client";

import { useT } from "../t";
// Part 2 of the Security design artboard (landing/Security.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:18px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("АЮУЛГҮЙ БАЙДАЛ")}
      </span>
      <h1 className="lp-h1 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.1]">
        {t("Хамгаалалт нэмэлт биш —")}
        <br />
        <span className="[color:var(--site-accent)]">{t("давхарга бүрт суурилсан")}</span>
      </h1>
      <p className="[margin:0] [max-width:520px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
        {t("Нэвтрэлтээс өгөгдлийн сан, хөтчөөс CI хүртэл — нэг давхарга алдвал дараагийнх нь барина.")}
      </p>
      <div className="[display:grid] [grid-template-columns:repeat(2,_minmax(0,_1fr))] [gap:10px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:16px] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:13px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column]">
            <b className="[font-size:28px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1] [color:var(--site-accent)]">{"6"}</b>
            <span className="[font-size:12.5px] [font-weight:600] [color:#4a5272]">{t("хамгаалалтын давхарга")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:16px] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:13px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column]">
            <b className="[font-size:28px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1] [color:#0b7a6b]">{"36"}</b>
            <span className="[font-size:12.5px] [font-weight:600] [color:#4a5272]">{t("кодод хэрэгжсэн хяналт")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:16px] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:13px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M21 21l-4.3-4.3M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column]">
            <b className="[font-size:28px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1] [color:#5b3fc4]">{"3"}</b>
            <span className="[font-size:12.5px] [font-weight:600] [color:#4a5272]">{t("автомат скан push бүрт")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:16px] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:13px] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column]">
            <b className="[font-size:28px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1] [color:#b23a26]">{"0"}</b>
            <span className="[font-size:12.5px] [font-weight:600] [color:#4a5272]">{t("нууц түлхүүр хөтөчид")}</span>
          </span>
        </div>
      </div>
      <a className="[font-size:14px] [font-weight:700]" href="#controls">
        {t("36 хяналтыг харах →")}
      </a>
    </div>
  );
}
