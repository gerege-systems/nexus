"use client";

import { useT } from "../t";
// Part 2 of the Developers design artboard (landing/Developers.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:30px] [padding:26px] [display:flex] [flex-direction:column] [gap:18px]">
      <div className="[display:flex] [justify-content:space-between] [align-items:center] [gap:12px] [flex-wrap:wrap]">
        <b className="[display:flex] [align-items:center] [gap:8px] [font-size:12px] [letter-spacing:0.1em] [color:var(--site-accent)]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:var(--site-accent)]" />
          {t("МОДУЛЬ → БИНАРЬ → КАТАЛОГ")}
        </b>
        <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
          {"pkg/nexus"}
        </code>
      </div>
      <div className="[position:relative]">
        <span
          className="lp-7-line [position:absolute] [left:16%] [right:16%] [top:27px] [height:3px] [border-radius:2px] [background:linear-gradient(90deg,_#5a95f0,_#a78bfa,_#3cc4ad)] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="lp-3 [position:relative] [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:16px]">
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [outline:8px_solid_#ffffff] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
              </svg>
              <span className="[position:absolute] [right:-9px] [top:-9px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"1"}
              </span>
            </span>
            <b className="[font-size:17px] [font-weight:800] [color:var(--site-accent)]">{t("Гэрээгээ хэрэгжүүл")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("App юу болохоо өөрөө зарлана")}</span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px] [border-radius:16px] [background:var(--site-tint)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_18%,_#ffffff)] [display:flex] [gap:6px] [flex-wrap:wrap] [justify-content:center]">
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
                {"ID()"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
                {"Permissions()"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
                {"Menus()"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
                {"RegisterRoutes()"}
              </code>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [outline:8px_solid_#ffffff] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 16V8l-9-5-9 5v8l9 5 9-5zM3.3 7L12 12l8.7-5M12 22V12" />
              </svg>
              <span className="[position:absolute] [right:-9px] [top:-9px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"2"}
              </span>
            </span>
            <b className="[font-size:17px] [font-weight:800] [color:#5b3fc4]">{t("Distribution-д угсар")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("Компиляцын үеийн бүртгэл — нэг бинарь")}</span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px] [border-radius:16px] [background:#f4f0fe] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_18%,_#ffffff)] [display:flex] [gap:6px] [flex-wrap:wrap] [justify-content:center]">
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
                {"nexus.Register"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
                {"host.Run()"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
                {"go get …@vX.Y.Z"}
              </code>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [outline:8px_solid_#ffffff] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
              </svg>
              <span className="[position:absolute] [right:-9px] [top:-9px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"3"}
              </span>
            </span>
            <b className="[font-size:17px] [font-weight:800] [color:#0b7a6b]">{t("Каталогоор суулга")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("Байгууллага суулгах хүртэл зам нь 403")}</span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px] [border-radius:16px] [background:#eaf8f4] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_18%,_#ffffff)] [display:flex] [gap:6px] [flex-wrap:wrap] [justify-content:center]">
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
                {"catalog/apps.json"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
                {"Ed25519"}
              </code>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
                {"App Store"}
              </code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
