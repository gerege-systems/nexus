"use client";

import { useT } from "../t";
// Part 11 of the Applications design artboard (landing/Apps.dc.html).
export default function Part11() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [flex-direction:column] [gap:12px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {"NATIVE"}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:31px] [font-weight:800] [letter-spacing:-0.035em] [line-height:1.12]">
          {t("Дөрвөн удаа бичсэн апп биш")}
          <br />
          <span className="[color:var(--site-accent)]">{t("дөрвөн удаа савласан нэг апп")}</span>
        </h2>
      </div>
      <div className="[display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:10px]">
        <div className="[padding:14px_6px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [box-shadow:0_8px_18px_-14px_rgba(15,26,74,0.4)]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M16 3c-1 1-2 2-2 3.5 1.5 0 3-1.2 3-3.5zM12 7c-2.5 0-4 2-4 5 0 4 2.5 9 4.5 9 1 0 1.5-.7 2.5-.7s1.5.7 2.5.7c1.5 0 3-3 3.5-5-2-1-2.5-4-.5-5.5-1-1.3-2.5-2-3.5-2-1.5 0-2 .8-3 .8S13.5 7 12 7z" />
            </svg>
          </span>
          <b className="[font-size:12.5px] [font-weight:800] [text-align:center]">{"macOS"}</b>
        </div>
        <div className="[padding:14px_6px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [box-shadow:0_8px_18px_-14px_rgba(15,26,74,0.4)]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2" />
            </svg>
          </span>
          <b className="[font-size:12.5px] [font-weight:800] [text-align:center]">{"iOS · iPadOS"}</b>
        </div>
        <div className="[padding:14px_6px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [box-shadow:0_8px_18px_-14px_rgba(15,26,74,0.4)]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M3 5l8-1v8H3zM13 4l8-1v9h-8zM3 13h8v8l-8-1zM13 13h8v8l-8-1z" />
            </svg>
          </span>
          <b className="[font-size:12.5px] [font-weight:800] [text-align:center]">{"Windows"}</b>
        </div>
        <div className="[padding:14px_6px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [box-shadow:0_8px_18px_-14px_rgba(15,26,74,0.4)]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M5 10h14v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM5 10a7 7 0 0 1 14 0M9 6.5h.01M15 6.5h.01" />
            </svg>
          </span>
          <b className="[font-size:12.5px] [font-weight:800] [text-align:center]">{"Android"}</b>
        </div>
      </div>
      <svg aria-hidden="true" width="100%" height="26" viewBox="0 0 400 26" preserveAspectRatio="none">
        <path
          d="M50 0 C50 16 200 10 200 26 M150 0 C150 14 200 12 200 26 M250 0 C250 14 200 12 200 26 M350 0 C350 16 200 10 200 26"
          fill="none"
          stroke="#a9c4f5"
          strokeWidth="1.6"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="[padding:16px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#cfe1fb] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_16px_30px_-22px_rgba(24,105,235,0.6)]">
        <div className="[display:flex] [justify-content:space-between] [align-items:center] [gap:8px] [flex-wrap:wrap]">
          <span className="[display:flex] [align-items:center] [gap:8px]">
            <span className="[width:32px] [height:32px] [border-radius:10px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M4 12h4l2-6 4 12 2-6h4" />
              </svg>
            </span>
            <b className="[font-size:14.5px]">{t("Нэг bridge гэрээ")}</b>
          </span>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
            {"SHELL_CONTRACT v1.6"}
          </code>
        </div>
        <div className="lp-feat [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:8px]">
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 11c0 3-1 6-3 8M8 6a6 6 0 0 1 10 4c0 2 0 4-.5 6M5 10a7 7 0 0 1 1-3.5M12 11v1" />
              </svg>
            </span>
            {t("Биометр")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4" />
              </svg>
            </span>
            {t("Мэдэгдэл · badge")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
              </svg>
            </span>
            {t("Хэвлэх")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              </svg>
            </span>
            {t("Файл хадгалах")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M7 12h10" />
              </svg>
            </span>
            {t("Баримт скан")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_10px] [border-radius:12px] [background:#f5f7fc] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
            <span className="[color:var(--site-accent)] [display:flex]">
              <svg
                aria-hidden="true"
                width="15"
                height="15"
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
            {t("Түгжих · дахин нэвтрэх")}
          </span>
        </div>
      </div>
    </>
  );
}
