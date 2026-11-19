"use client";

import { useT } from "../t";
// Part 7 of the Console design artboard (landing/Console.dc.html).
export default function Part7() {
  const t = useT();
  return (
    <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1.5fr)_minmax(0,_1fr)] [gap:14px] [align-items:stretch]">
      <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px] [display:flex] [flex-direction:column] [gap:18px]">
        <div className="[display:flex] [gap:12px] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:18px] [font-weight:800]">{t("Нөөцлөлтийн зам")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("Шифрлэх түлхүүргүй бол юу ч хостоос гарахгүй")}</span>
          </div>
        </div>
        <div className="[position:relative] [flex:1] [display:flex] [align-items:center]">
          <span
            className="lp-7-line [position:absolute] [left:12%] [right:12%] [top:28px] [border-top:2px_dashed_#cdede5]"
            aria-hidden="true"
          />
          <div className="lp-4 [position:relative] [width:100%] [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:10px]">
            <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:56px] [height:56px] [border-radius:18px] [background:#ffffff] [border:1.5px_solid_#9ddccf] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                  <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
                </svg>
              </span>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#0b7a6b]">{"01 · 03:15"}</span>
              <b className="[font-size:14px] [font-weight:800]">{"pg_dump"}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Өдөр бүр")}</span>
            </div>
            <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:56px] [height:56px] [border-radius:18px] [background:#ffffff] [border:1.5px_solid_#9ddccf] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                  <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
              </span>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#0b7a6b]">{"02"}</span>
              <b className="[font-size:14px] [font-weight:800]">{t("age шифрлэлт")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{"Fail-closed"}</span>
            </div>
            <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:56px] [height:56px] [border-radius:18px] [background:#ffffff] [border:1.5px_solid_#9ddccf] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                  <path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 1 0 6 16.5V19z" />
                </svg>
              </span>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#0b7a6b]">{"03"}</span>
              <b className="[font-size:14px] [font-weight:800]">{t("Гадаад bucket")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Эх сервер устгаж чадахгүй")}</span>
            </div>
            <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                  <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
                </svg>
              </span>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#0b7a6b]">{t("04 · 7 хоног")}</span>
              <b className="[font-size:14px] [font-weight:800]">{t("Бүрэн сэргээлт")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Хаягдах контейнерт шалгана")}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="[background:linear-gradient(160deg,_#ffffff,_var(--site-tint))] [border:1px_solid_#dfe6f5] [border-radius:26px] [padding:24px] [display:flex] [flex-direction:column] [gap:14px]">
        <div className="[display:flex] [gap:12px] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2v6M12 22v-6M4.9 4.9l4.2 4.2M19.1 19.1l-4.2-4.2" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:18px] [font-weight:800]">{t("Тасалдалгүй шинэчлэл")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("Хуучин хувилбар шинэ нь бэлэн болтол ажилласаар.")}</span>
          </div>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:8px] [padding:14px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
          <div className="[display:grid] [grid-template-columns:28px_minmax(0,_1fr)_96px] [gap:10px] [align-items:center]">
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:700]">{"v1"}</code>
            <span className="[height:8px] [border-radius:4px] [background:#eceff7] [display:block]" aria-hidden="true">
              <span className="[display:block] [width:100%] [height:100%] [border-radius:4px] [background:#a9c4f5]" />
            </span>
            <span className="[font-size:11.5px] [color:#4a5272]">{t("ажиллаж байна")}</span>
          </div>
          <div className="[display:grid] [grid-template-columns:28px_minmax(0,_1fr)_96px] [gap:10px] [align-items:center]">
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:700]">{"v2"}</code>
            <span className="[height:8px] [border-radius:4px] [background:#eceff7] [display:block]" aria-hidden="true">
              <span className="[display:block] [width:70%] [height:100%] [border-radius:4px] [background:var(--site-accent)]" />
            </span>
            <span className="[font-size:11.5px] [color:#4a5272]">{t("бэлтгэж байна")}</span>
          </div>
        </div>
        <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"✓"}
          </span>
          {t("Миграц expand → contract: нэг хувилбарын турш хойш нийцтэй.")}
        </span>
        <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"✓"}
          </span>
          {t("Миграц бүр өөрийн транзакцад — унавал буцна.")}
        </span>
      </div>
    </div>
  );
}
