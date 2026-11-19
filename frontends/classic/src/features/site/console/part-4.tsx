"use client";

import { useT } from "../t";
// Part 4 of the Console design artboard (landing/Console.dc.html).
export default function Part4() {
  const t = useT();
  return (
    <div className="lp-mock [flex:1] [display:grid] [grid-template-columns:170px_minmax(0,_1fr)]">
      <div className="[padding:12px] [background:#fafbfe] [border-right:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:4px]">
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:#fff4e0] [color:#9a5a00] [font-size:12px] [font-weight:700]">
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
            <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20" />
          </svg>
          {t("Байгууллагын мөчлөг")}
        </span>
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:12px] [font-weight:700]">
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
            <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
          </svg>
          {t("Квот ба хэмжилт")}
        </span>
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:12px] [font-weight:700]">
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
            <path d="M4 22V4M4 4h12l-2 4 2 4H4" />
          </svg>
          {"Feature flag"}
        </span>
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:12px] [font-weight:700]">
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
            <path d="M3 11l18-8v18L3 13zM7 13v6" />
          </svg>
          {t("Зарлал")}
        </span>
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:12px] [font-weight:700]">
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
            <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
          </svg>
          {t("Нөөц ба deploy")}
        </span>
        <span className="[display:flex] [align-items:center] [gap:8px] [padding:8px_9px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:12px] [font-weight:700]">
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
            <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
          </svg>
          {t("Холболтууд")}
        </span>
      </div>
      <div className="[position:relative] [padding:16px] [display:flex] [flex-direction:column] [gap:10px]">
        <div className="[display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:8px]">
          <div className="[padding:10px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:2px]">
            <span className="[font-size:10.5px] [font-weight:700] [color:#5f6989]">{t("Байгууллага")}</span>
            <b className="[font-size:17px] [font-weight:800] [color:var(--site-accent)]">{"24"}</b>
          </div>
          <div className="[padding:10px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:2px]">
            <span className="[font-size:10.5px] [font-weight:700] [color:#5f6989]">{t("Квот")}</span>
            <b className="[font-size:17px] [font-weight:800] [color:#9a5a00]">{"68%"}</b>
          </div>
          <div className="[padding:10px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:2px]">
            <span className="[font-size:10.5px] [font-weight:700] [color:#5f6989]">{t("Нөөц")}</span>
            <b className="[font-size:17px] [font-weight:800] [color:#0b7a6b]">{"✓ 03:15"}</b>
          </div>
        </div>
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <b className="[font-size:14px]">{t("Байгууллагууд")}</b>
          <span className="[padding:5px_10px] [border-radius:8px] [background:#9a5a00] [color:#ffffff] [font-size:11.5px] [font-weight:700]">
            {t("+ үүсгэх")}
          </span>
        </div>
        <div className="[padding:10px_12px] [border-radius:12px] [border:1px_solid_#eceff7] [display:grid] [grid-template-columns:minmax(0,_1fr)_90px_auto] [gap:10px] [align-items:center]">
          <b className="[font-size:12.5px]">{t("Ачир ХХК")}</b>
          <span className="[height:6px] [border-radius:3px] [background:#eceff7] [display:block]" aria-hidden="true">
            <span className="[display:block] [width:72%] [height:100%] [border-radius:3px] [background:var(--site-accent)]" />
          </span>
          <span className="[font-size:11px] [font-weight:700] [color:#0b7a6b]">{t("идэвхтэй")}</span>
        </div>
        <div className="[padding:10px_12px] [border-radius:12px] [border:1px_solid_#eceff7] [display:grid] [grid-template-columns:minmax(0,_1fr)_90px_auto] [gap:10px] [align-items:center]">
          <b className="[font-size:12.5px]">{t("Тэнгэр LLC")}</b>
          <span className="[height:6px] [border-radius:3px] [background:#eceff7] [display:block]" aria-hidden="true">
            <span className="[display:block] [width:45%] [height:100%] [border-radius:3px] [background:var(--site-accent)]" />
          </span>
          <span className="[font-size:11px] [font-weight:700] [color:#0b7a6b]">{t("идэвхтэй")}</span>
        </div>
        <div className="[padding:10px_12px] [border-radius:12px] [border:1px_solid_#eceff7] [display:grid] [grid-template-columns:minmax(0,_1fr)_90px_auto] [gap:10px] [align-items:center]">
          <b className="[font-size:12.5px]">{t("Од Систем")}</b>
          <span className="[height:6px] [border-radius:3px] [background:#eceff7] [display:block]" aria-hidden="true">
            <span className="[display:block] [width:18%] [height:100%] [border-radius:3px] [background:var(--site-accent)]" />
          </span>
          <span className="[font-size:11px] [font-weight:700] [color:#9a5a00]">{t("түр зогсоосон")}</span>
        </div>
        <div className="[margin-top:auto] [display:grid] [grid-template-columns:minmax(0,_1fr)_180px] [gap:10px]">
          <div className="[padding:12px] [border-radius:14px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:6px]">
            <b className="[display:flex] [align-items:center] [gap:6px] [font-size:12px]">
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
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6" />
              </svg>
              {t("Аудит")}
            </b>
            <span className="[display:flex] [align-items:center] [gap:6px] [font-size:11px] [color:#4a5272]">
              <span className="[width:6px] [height:6px] [border-radius:50%] [background:#9a5a00]" />
              <code className="[font-family:var(--font-landing-mono)] [font-weight:600] [color:#0f1a4a]">{"operator"}</code>
              {t("квот өөрчилсөн")}
            </span>
            <span className="[display:flex] [align-items:center] [gap:6px] [font-size:11px] [color:#4a5272]">
              <span className="[width:6px] [height:6px] [border-radius:50%] [background:#b23a26]" />
              <code className="[font-family:var(--font-landing-mono)] [font-weight:600] [color:#0f1a4a]">{"support"}</code>
              {t("impersonation · 15 мин")}
            </span>
            <span className="[display:flex] [align-items:center] [gap:6px] [font-size:11px] [color:#4a5272]">
              <span className="[width:6px] [height:6px] [border-radius:50%] [background:#5b3fc4]" />
              <code className="[font-family:var(--font-landing-mono)] [font-weight:600] [color:#0f1a4a]">{"auditor"}</code>
              {t("аудит уншсан")}
            </span>
          </div>
          <div className="[padding:12px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [box-shadow:0_16px_30px_-18px_rgba(15,26,74,0.5)] [display:flex] [flex-direction:column] [gap:8px]">
            <b className="[display:flex] [align-items:center] [gap:6px] [font-size:12.5px]">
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
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              {t("TOTP код")}
            </b>
            <div className="[display:grid] [grid-template-columns:repeat(6,_1fr)] [gap:4px]">
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_#e6eaf5] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]">
                {"4"}
              </span>
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_#e6eaf5] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]">
                {"8"}
              </span>
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_#e6eaf5] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]">
                {"2"}
              </span>
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_var(--site-accent)] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]" />
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_#e6eaf5] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]" />
              <span className="[height:26px] [border-radius:7px] [border:1px_solid_#e6eaf5] [background:#f6f8fc] [display:flex] [align-items:center] [justify-content:center] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
