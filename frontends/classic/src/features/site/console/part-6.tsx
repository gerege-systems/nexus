"use client";

import { useT } from "../t";
// Part 6 of the Console design artboard (landing/Console.dc.html).
export default function Part6() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("НАЙДВАРТАЙ АЖИЛЛАГАА")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
          {t("Ачаалал, алдаа, гамшигт бэлэн")}
        </h2>
        <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          {t("Хэт ачаалалд унахгүй, алдааг түрүүлж мэдэнэ, өгөгдлөө хэзээ ч алдахгүй.")}
        </p>
      </div>
      <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:14px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [display:flex] [flex-direction:column]">
          <div className="[padding:20px_20px_0] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [justify-content:space-between] [align-items:center]">
              <span className="[width:42px] [height:42px] [border-radius:13px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" />
                </svg>
              </span>
              <span className="[display:inline-flex] [align-items:center] [gap:5px] [font-size:11px] [font-weight:700] [color:#0b7a6b]">
                <span className="nx-led [width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
                {t("ажиллаж байна")}
              </span>
            </div>
            <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:var(--site-accent)] [line-height:1]">
              {"1000"}
            </b>
            <b className="[font-size:15px] [font-weight:800]">{t("Зэрэг хүсэлтийн тааз")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("Түүнээс хойш шууд 503 — дараалал уртсаж бүгд хүлээхээс, зарим нь шууд хариу авах нь дээр.")}
            </span>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
              {"LoadShedder"}
            </code>
          </div>
          <div className="[margin-top:auto] [padding-top:14px]">
            <svg className="[display:block]" aria-hidden="true" width="100%" height="36" viewBox="0 0 100 36" preserveAspectRatio="none">
              <polygon points="0,36 0,30 14,22 28,26 42,14 56,18 70,8 84,12 100,4 100,36" fill="#e8f0fd" />
              <polyline
                points="0,30 14,22 28,26 42,14 56,18 70,8 84,12 100,4"
                fill="none"
                stroke="var(--site-accent)"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [display:flex] [flex-direction:column]">
          <div className="[padding:20px_20px_0] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [justify-content:space-between] [align-items:center]">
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
              <span className="[display:inline-flex] [align-items:center] [gap:5px] [font-size:11px] [font-weight:700] [color:#0b7a6b]">
                <span className="nx-led [width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
                {t("ажиллаж байна")}
              </span>
            </div>
            <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#0b7a6b] [line-height:1]">{"03:15"}</b>
            <b className="[font-size:15px] [font-weight:800]">{t("Өдөр бүрийн нөөц")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("Хостоос гарахаас өмнө шифрлэгдэж, эх сервер устгаж чадахгүй газар хадгалагдана.")}
            </span>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
              {"restic · age · off-site"}
            </code>
          </div>
          <div className="[margin-top:auto] [padding-top:14px]">
            <svg className="[display:block]" aria-hidden="true" width="100%" height="36" viewBox="0 0 100 36" preserveAspectRatio="none">
              <polygon points="0,36 0,33 14,25 28,29 42,17 56,21 70,11 84,15 100,7 100,36" fill="#eaf8f4" />
              <polyline
                points="0,33 14,25 28,29 42,17 56,21 70,11 84,15 100,7"
                fill="none"
                stroke="#0b7a6b"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [display:flex] [flex-direction:column]">
          <div className="[padding:20px_20px_0] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [justify-content:space-between] [align-items:center]">
              <span className="[width:42px] [height:42px] [border-radius:13px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
                </svg>
              </span>
              <span className="[display:inline-flex] [align-items:center] [gap:5px] [font-size:11px] [font-weight:700] [color:#0b7a6b]">
                <span className="nx-led [width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
                {t("ажиллаж байна")}
              </span>
            </div>
            <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#5b3fc4] [line-height:1]">{"OTel"}</b>
            <b className="[font-size:15px] [font-weight:800]">{t("Метрик → trace")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("Удаан цэг бүр тухайн хүсэлтийн trace руу нээгдэнэ. Гадаад систем бүрийн хоцрогдол тусдаа.")}
            </span>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
              {"Prometheus · Loki · Grafana"}
            </code>
          </div>
          <div className="[margin-top:auto] [padding-top:14px]">
            <svg className="[display:block]" aria-hidden="true" width="100%" height="36" viewBox="0 0 100 36" preserveAspectRatio="none">
              <polygon points="0,36 0,30 14,22 28,26 42,14 56,18 70,8 84,12 100,4 100,36" fill="#f4f0fe" />
              <polyline
                points="0,30 14,22 28,26 42,14 56,18 70,8 84,12 100,4"
                fill="none"
                stroke="#5b3fc4"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [display:flex] [flex-direction:column]">
          <div className="[padding:20px_20px_0] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [justify-content:space-between] [align-items:center]">
              <span className="[width:42px] [height:42px] [border-radius:13px] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01" />
                </svg>
              </span>
              <span className="[display:inline-flex] [align-items:center] [gap:5px] [font-size:11px] [font-weight:700] [color:#0b7a6b]">
                <span className="nx-led [width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
                {t("ажиллаж байна")}
              </span>
            </div>
            <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#9a5a00] [line-height:1]">{"N×"}</b>
            <b className="[font-size:15px] [font-weight:800]">{t("Олон replica")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("Redis-ээр кэш цэвэрлэгээ ба rate limit дундаа. Redis-гүй бол ганц процессын горимоор ажиллана.")}
            </span>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [background:#fff4e0] [padding:3px_8px] [border-radius:6px]">
              {"Redis · shared rate limit"}
            </code>
          </div>
          <div className="[margin-top:auto] [padding-top:14px]">
            <svg className="[display:block]" aria-hidden="true" width="100%" height="36" viewBox="0 0 100 36" preserveAspectRatio="none">
              <polygon points="0,36 0,33 14,25 28,29 42,17 56,21 70,11 84,15 100,7 100,36" fill="#fff4e0" />
              <polyline
                points="0,33 14,25 28,29 42,17 56,21 70,11 84,15 100,7"
                fill="none"
                stroke="#9a5a00"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
      </div>
    </>
  );
}
