"use client";

import { useT } from "../t";
// Part 8 of the Console design artboard (landing/Console.dc.html).
export default function Part8() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:26px] [display:flex] [flex-direction:column] [gap:18px]">
      <div className="[display:flex] [justify-content:space-between] [gap:16px] [flex-wrap:wrap] [align-items:center]">
        <div className="[display:flex] [gap:12px] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:22px] [font-weight:800]">{t("Сэрэмжлүүлэг")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("6 бүлэг · эвдрэхээс өмнө мэдэгдэнэ")}</span>
          </div>
        </div>
        <div className="[display:flex] [align-items:center] [gap:0] [flex-wrap:wrap] [row-gap:8px]">
          <span className="[display:inline-flex] [align-items:center] [gap:7px] [padding:8px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:700]">
            <span className="[color:#9a5a00] [display:flex]">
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
                <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
              </svg>
            </span>
            {"Prometheus"}
          </span>
          <span className="[width:28px] [border-top:2px_dashed_#cbd6ee]" aria-hidden="true" />
          <span className="[display:inline-flex] [align-items:center] [gap:7px] [padding:8px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:700]">
            <span className="[color:#b23a26] [display:flex]">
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
                <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              </svg>
            </span>
            {"Alertmanager"}
          </span>
          <span className="[width:28px] [border-top:2px_dashed_#cbd6ee]" aria-hidden="true" />
          <span className="[display:inline-flex] [align-items:center] [gap:7px] [padding:8px_12px] [border-radius:12px] [background:#f6f8fc] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:700]">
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
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </span>
            {t("Мэдэгдэл")}
          </span>
        </div>
      </div>
      <div className="[display:grid] [grid-template-columns:auto_minmax(0,_1fr)_auto] [gap:14px] [align-items:center] [padding:16px_18px] [border-radius:18px] [background:#fdf0ed] [border:1px_solid_#f7d3cb]">
        <span className="[position:relative] [width:14px] [height:14px] [border-radius:50%] [background:#ef4444]">
          <span className="nx-led [position:absolute] [inset:-5px] [border-radius:50%] [border:2px_solid_#ef4444]" />
        </span>
        <div className="[display:flex] [flex-direction:column] [gap:3px]">
          <code className="[font-family:var(--font-landing-mono)] [font-size:13.5px] [font-weight:600] [color:#b23a26]">
            {"NexusBackupNotLeavingTheHost"}
          </code>
          <span className="[font-size:13px] [color:#2b3664]">
            {t("Нөөц хостоос гараагүй — шалтгаан нь nexus_backup_offsite_status-д.")}
          </span>
        </div>
        <span className="[padding:4px_10px] [border-radius:9999px] [background:#b23a26] [color:#ffffff] [font-size:11px] [font-weight:800]">
          {"FIRING"}
        </span>
      </div>
      <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:10px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{"API"}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">
              {t("Унтарсан, латенси, алдааны төсөв хурдан ба удаан шатах")}
            </span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:#eceff7] [color:#2b3664] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Дэд бүтэц")}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">
              {t("Диск, санах ой, Postgres, Redis, контейнер, TLS")}
            </span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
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
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Консол")}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">{t("Нэвтрэлт унах, түгжээ, break-glass ашиглалт")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Гадаад систем")}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">{t("Удаан, доройтсон, бүтэлгүй — систем бүрээр")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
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
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Нөөцлөлт")}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">{t("Бүтэлгүй, хуучирсан, хостоос гараагүй")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [gap:12px] [align-items:flex-start]">
          <span className="[width:38px] [height:38px] [flex:none] [border-radius:12px] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:3px]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Хяналт өөрөө")}</b>
            <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">
              {t("Alertmanager чимээгүй, дүрэм тооцоолж чадахгүй")}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
