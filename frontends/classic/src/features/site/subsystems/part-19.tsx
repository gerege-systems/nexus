"use client";

import { useT } from "../t";
// Part 19 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part19() {
  const t = useT();
  return (
    <>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"05"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("Хяналт")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#b23a26] [background:#fdf0ed] [padding:3px_8px] [border-radius:6px]">
              {"OTel · Grafana"}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:#fdf0ed] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:#b23a26] [white-space:nowrap]">{"6"}</b>
            <span className="[font-size:11px] [font-weight:700] [color:#b23a26]">{t("сэрэмжлүүлэг")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t(
            "Метрик, лог, trace — app нэмэлт код бичихгүй. Удаан цэг бүр тухайн хүсэлтийн trace руу нээгдэнэ. API, дэд бүтэц, консол, гадаад систем, нөөц, хяналт өөрөө унтарвал дуугарна.",
          )}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Exemplar → trace"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Loki лог")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Alertmanager"}
            </span>
          </div>
        </div>
      </div>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"06"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("Төр ба төлбөр")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#2b3664] [background:#eceff7] [padding:3px_8px] [border-radius:6px]">
              {t("Төрийн гарц · Төлбөр")}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:#eceff7] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:#2b3664] [white-space:nowrap]">{"4"}</b>
            <span className="[font-size:11px] [font-weight:700] [color:#2b3664]">{t("холболт")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t("Төрийн гарц, Төлбөрийн гарц, Webhook, захиалгат REST — оператор нэг удаа тохируулна, түлхүүрийг цөм битүүмжилнэ.")}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Төрийн гарц")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Төлбөр")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Webhook · REST"}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
