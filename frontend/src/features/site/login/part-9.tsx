"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 9 of the Login design artboard (landing/Login.dc.html).
export default function Part9() {
  const t = useT();
  return (
    <>
      <div
        className="[position:absolute] [inset:0] [background:linear-gradient(180deg,_rgba(245,247,252,0.92)_0%,_rgba(245,247,252,0.35)_32%,_rgba(245,247,252,0)_55%,_rgba(245,247,252,0.4)_78%,_rgba(245,247,252,0.95)_100%)] [pointer-events:none]"
        aria-hidden="true"
      />
      <div className="[position:relative] [display:flex] [justify-content:space-between] [align-items:center]">
        <Link className="[display:flex] [align-items:center] [gap:10px] [color:#0f1a4a]" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element -- the 3D mark is a small static file */}
          <img src="/brand.webp" width={34} height={34} alt="" />
          <b className="[font-size:19px] [font-weight:800] [letter-spacing:-0.02em]">
            {"Gerege "}
            <span className="[color:#1869eb]">{"Nexus"}</span>
          </b>
        </Link>
        <Link className="[font-size:13.5px] [font-weight:600] [color:#2b3664]" href="/">
          {"nexus.gerege.net ↗"}
        </Link>
      </div>
      <div className="[position:relative] [display:flex] [flex-direction:column] [gap:14px] [max-width:620px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#e8f0fd] [color:#1869eb] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("GEREGE ECO SYSTEM-ИЙН СУУРЬ ПЛАТФОРМ")}
        </span>
        <p className="lp-h1 [margin:0] [font-size:50px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.04]">
          {t("Нэг удаа нэвтэр.")}
          <br />
          <span className="[color:#1869eb]">{t("Бүх системд хүр.")}</span>
        </p>
        <p className="[margin:0] [font-size:16.5px] [color:#4a5272] [line-height:1.6]">
          {t("Байгууллагын бүх апп нэг данстай, нэг л удаа нэвтэрнэ.")}
        </p>
      </div>
      <div className="[flex:1]" />
      <div className="lp-3 [position:relative] [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:12px]">
        <div className="[padding:14px_16px] [border-radius:18px] [background:rgba(255,255,255,0.85)] [backdrop-filter:blur(8px)] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:#e8f0fd] [color:#1869eb] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
            <b className="[font-size:14.5px] [font-weight:800]">{"e-ID Mongolia"}</b>
            <span className="[font-size:12px] [color:#4a5272]">{"QR · App2App · PIN1 · PIN2"}</span>
          </span>
        </div>
        <div className="[padding:14px_16px] [border-radius:18px] [background:rgba(255,255,255,0.85)] [backdrop-filter:blur(8px)] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("Нэг session")}</b>
            <span className="[font-size:12px] [color:#4a5272]">{t("256 бит · 12 ц · 90 мин")}</span>
          </span>
        </div>
        <div className="[padding:14px_16px] [border-radius:18px] [background:rgba(255,255,255,0.85)] [backdrop-filter:blur(8px)] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
            <b className="[font-size:14.5px] [font-weight:800]">{t("RLS тусгаарлалт")}</b>
            <span className="[font-size:12px] [color:#4a5272]">{t("Байгууллага бүр өөрийн хананы цаана")}</span>
          </span>
        </div>
      </div>
      <span className="[position:relative] [font-size:12.5px] [color:#5f6989]">
        {t("© 2026 Gerege Systems LLC · Gerege Nexus · Gerege Eco System · Хаалттай платформ")}
      </span>
    </>
  );
}
