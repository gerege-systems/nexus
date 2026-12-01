"use client";

import { useT } from "../t";
// Part 15 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part15() {
  const t = useT();
  return (
    <>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://developer.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:var(--site-tint)] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Developer портал")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:var(--site-accent)] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"developer.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t("Бизнесийн логикоо бич. Нэвтрэлт, эрх, цэс, миграц, тайлан, AI хэрэгслийг платформоос авна.")}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Go модулийн SDK")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("OIDC клиент ба Mini app")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("nexustest тестийн багц")}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://admin.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#fff4e0] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#9a5a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Операторын консол")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#9a5a00] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"admin.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Байгууллага үүсгэх, түр зогсоох, эрх олгох, аудит унших. Хэрэглэгчийн нэвтрэлтээс тусдаа бүртгэл, тусдаа cookie, хоёр дахь хүчин зүйл заавал.",
          )}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"TOTP"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("4 үүрэг")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Аудиттай")}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://reports.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#f4f0fe] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Дата агуулах")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#5b3fc4] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"reports.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Үйл ажиллагааны системүүдээс цаг тутам ачаалж, бизнесийн нэр томьёогоор загварчилсан агуулах. Дээр нь BI самбар ба үгээр асуух AI — консолын операторын дансаар.",
          )}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Цаг тутам")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"BI"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"AI"}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
      <a
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://backups.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#eaf8f4] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("Нөөцлөлт")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0b7a6b] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"backups.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Өдөр бүр 02:45-д бүтэн dump, restic-ээр шифрлэж тусдаа сервер дээрх S3 руу. Сүүлийн нөөц, хэмжээ, сэргээлтийн туршилт — консолын дансаар нэг дэлгэцэнд; 26 цаг, 30 хоногийн дүрэмтэй.",
          )}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"restic"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"S3"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("6 сар хадгална")}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
    </>
  );
}
