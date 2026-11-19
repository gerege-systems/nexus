"use client";

import { useT } from "../t";
// Part 18 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part18() {
  const t = useT();
  return (
    <>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"01"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("Эрх ба хаалга")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
              {"Permissions · RBAC"}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:var(--site-tint)] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:var(--site-accent)] [white-space:nowrap]">{"403"}</b>
            <span className="[font-size:11px] [font-weight:700] [color:var(--site-accent)]">{t("суулгаагүй бол")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t(
            "App эрхээ зарлахад л хангалттай — шалгалтыг платформ хийнэ. Цэсэнд хэн юу харахыг RBAC шийднэ, суулгаагүй эсвэл унтраасан аппын зам хаалттай.",
          )}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("App эрхээ зарлана")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Цэс RBAC-аар")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Байгууллага бүрээр")}
            </span>
          </div>
        </div>
      </div>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"02"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("Тоон гарын үсэг")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
              {"nexus.Signer"}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:#f4f0fe] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:#5b3fc4] [white-space:nowrap]">{"PIN2"}</b>
            <span className="[font-size:11px] [font-weight:700] [color:#5b3fc4]">{t("баталгаажсан")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t(
            "App баримтаа өгөхөд л PDF-д PAdES гарын үсэг зурагдана. e-ID-ээр зурсан нь хуулийн баталгаажсан хүчинтэй, байгууллагын нэрийн өмнөөс HSM рэйл бас бий.",
          )}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"PAdES"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"e-ID · HSM"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Нэг баримтын сан")}
            </span>
          </div>
        </div>
      </div>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"03"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("AI туслах")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
              {t("Олон LLM провайдер")}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:#eaf8f4] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:#0b7a6b] [white-space:nowrap]">{"5"}</b>
            <span className="[font-size:11px] [font-weight:700] [color:#0b7a6b]">{t("провайдер")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t(
            "Gemini, OpenAI, Anthropic Claude, DeepSeek, Qwen — оператор сонгоно. Туслах нь app-ын бүртгэсэн хэрэгслийг (function calling) дуудаж бодит өгөгдлөөр хариулна.",
          )}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Чат ба хэрэгсэл")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Яриа ↔ текст")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Орчуулга")}
            </span>
          </div>
        </div>
      </div>
      <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px] [box-sizing:border-box]">
        <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#5f6989]">{"04"}</span>
            <b className="[font-size:19px] [font-weight:800]">{t("Тайлан")}</b>
            <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [background:#fff4e0] [padding:3px_8px] [border-radius:6px]">
              {"nexus.RegisterReport"}
            </code>
          </div>
          <div className="[flex:none] [min-width:84px] [padding:10px] [border-radius:16px] [background:#fff4e0] [text-align:center] [display:flex] [flex-direction:column]">
            <b className="[font-size:22px] [font-weight:800] [color:#9a5a00] [white-space:nowrap]">{t("30 сек")}</b>
            <span className="[font-size:11px] [font-weight:700] [color:#9a5a00]">{t("query тааз")}</span>
          </div>
        </div>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">
          {t("App тайлангаа зарлана, хөдөлгүүр ажиллуулна, хуваарьтай илгээж экспортлоно. Нэг удаан тайлан бусад хүсэлтийг хүлээлгэхгүй.")}
        </span>
        <div className="[margin-top:auto]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Хуваарь")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Экспорт ба хүргэлт")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#eceff7] [color:#2b3664] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Байгууллага хооронд")}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
