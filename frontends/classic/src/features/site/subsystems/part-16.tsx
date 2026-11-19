"use client";

import { useT } from "../t";
// Part 16 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part16() {
  const t = useT();
  return (
    <>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://monitoring.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#fdf0ed] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#b23a26_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#b23a26_22%,_#ffffff)] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Хяналт")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#b23a26] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"monitoring.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t(
            "API-ийн ачаалал, алдаа, p95, гадаад системүүд, дэд бүтэц, дохио — Prometheus-ээс хугацааны графикаар, консолын операторын дансаар. Хэмжигдээгүй зүйл эвдэрсэн ч мэдэгддэггүй.",
          )}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Prometheus"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Alertmanager"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Консолын нэвтрэлт")}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://docs.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#eceff7] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#2b3664_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#2b3664_22%,_#ffffff)] [color:#2b3664] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Баримт бичиг")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"docs.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t("Кодоос уншиж бичсэн архитектур, app бичих, танилт, ажиллагаа. Зорилго биш — одоогийн байдал. Монгол, англиар.")}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"MkDocs"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("2 хэл")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Кодоос шалгагдсан")}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#eceff7] [color:#2b3664] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
    </>
  );
}
