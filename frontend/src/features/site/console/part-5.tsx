"use client";

import { Fragment } from "react";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 5 of the Console design artboard (landing/Console.dc.html).
export default function Part5({ v }: { v: Vals }) {
  const t = useT();
  return (
    <section className="[padding:80px_20px_0]" id="roles">
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-end] [gap:16px] [flex-wrap:wrap]">
          <div className="[display:flex] [flex-direction:column] [gap:10px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("ҮҮРЭГ БА ЧАДВАР")}
            </span>
            <h2 className="lp-h2 [margin:0] [font-size:38px] [font-weight:800] [letter-spacing:-0.035em]">
              {t("4 үүрэг · ")}
              <span className="[color:var(--site-accent)]">{t("15 чадвар")}</span>
            </h2>
          </div>
          <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [color:#4a5272]">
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
              <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            {t("Үүрэг дээр дарж эрхийн хүснэгтээс тодруулна уу.")}
          </span>
        </div>
        <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:12px]">
          {v.roles.map((r, i) => (
            <Fragment key={i}>
              <button
                className="[position:relative] [overflow:hidden] [padding:20px] [border-radius:24px] [display:flex] [flex-direction:column] [gap:12px] [font:inherit] [color:#0f1a4a] [text-align:left] [cursor:pointer]"
                type="button"
                onClick={r.pick}
                aria-pressed={r.onStr}
                style={{ border: `1px solid ${r.border}`, background: `${r.bg}`, boxShadow: `${r.shadow}` }}
              >
                <span className="[display:flex] [justify-content:space-between] [align-items:center]">
                  <span
                    className="[width:44px] [height:44px] [border-radius:14px] [display:flex] [align-items:center] [justify-content:center]"
                    style={{ background: `${r.iconBg}`, color: `${r.iconFg}` }}
                  >
                    <svg
                      aria-hidden="true"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={r.icon} />
                    </svg>
                  </span>
                  <span className="[padding:3px_9px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#fbe3b8] [font-size:11.5px] [font-weight:800] [color:#9a5a00]">
                    {r.caps}
                  </span>
                </span>
                <code className="[font-family:var(--font-landing-mono)] [font-size:16px] [font-weight:600] [color:#0f1a4a]">{r.id}</code>
                <span className="[font-size:13px] [color:#4a5272] [line-height:1.5]">{r.desc}</span>
                <span
                  className="[margin-top:auto] [height:6px] [border-radius:3px] [background:#f1f4fa] [display:block]"
                  aria-hidden="true"
                >
                  <span
                    className="[display:block] [height:100%] [border-radius:3px] [background:linear-gradient(90deg,_#f59e0b,_#9a5a00)]"
                    style={{ width: `${r.w}` }}
                  />
                </span>
              </button>
            </Fragment>
          ))}
        </div>
        <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [overflow:hidden]">
          <table className="lp-tbl [width:100%] [border-collapse:collapse] [font-size:14px]">
            <thead>
              <tr>
                <th className="[padding:16px_20px] [text-align:left] [border-bottom:1px_solid_#eceff7] [background:#f6f8fc] [font-size:12px] [letter-spacing:0.08em] [color:#5f6989]">
                  {t("ЧАДВАР")}
                </th>
                {v.cols.map((c, i) => (
                  <Fragment key={i}>
                    <th
                      className="[padding:14px_10px] [text-align:center] [border-bottom:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:13px]"
                      style={{ background: `${c.bg}`, color: `${c.fg}` }}
                    >
                      <span
                        className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9px]"
                        style={{ background: `${c.pill}` }}
                      >
                        {c.label}
                      </span>
                    </th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.matrix.map((m, i) => (
                <Fragment key={i}>
                  <tr>
                    <td className="[padding:13px_20px] [border-bottom:1px_solid_#f1f4fa] [font-weight:700]">
                      <span className="[display:inline-flex] [align-items:center] [gap:10px]">
                        <span className="[width:28px] [height:28px] [border-radius:9px] [background:#fff4e0] [color:#9a5a00] [display:inline-flex] [align-items:center] [justify-content:center]">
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
                            <path d={m.icon} />
                          </svg>
                        </span>
                        {m.name}
                      </span>
                    </td>
                    {m.cells.map((x, i) => (
                      <Fragment key={i}>
                        <td
                          className="[padding:13px_10px] [border-bottom:1px_solid_#f1f4fa] [text-align:center]"
                          aria-label={x.aria}
                          style={{ background: `${x.bg}` }}
                        >
                          <span
                            className="[display:inline-flex] [width:26px] [height:26px] [border-radius:9px] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
                            style={{ background: `${x.dotBg}`, color: `${x.dotFg}` }}
                          >
                            {x.mark}
                          </span>
                        </td>
                      </Fragment>
                    ))}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          <div className="[padding:14px_20px] [background:#f6f8fc] [border-top:1px_solid_#eceff7] [font-size:13px] [color:#4a5272]">
            {t("4 үүрэг · 15 чадвар · нэг хүснэгт — шат биш, үүрэг бүр өөр хариуцлагатай.")}
          </div>
        </div>
      </div>
    </section>
  );
}
