"use client";

import { Glyph, I, Tag, useSay, type Tone, min } from "@/shared/landing-kit";

/** The six things every app gets from the core instead of writing them again. */
export default function Core() {
  const say = useSay();
  const caps: { tone: Tone; icon: string; title: string; code: string; metric: string; label: string; text: string; tags: string[] }[] = [
    {
      tone: "blue",
      icon: I.shieldTick,
      title: say("Эрх ба хаалга", "Permissions and gates"),
      code: "Permissions · RBAC",
      metric: "403",
      label: say("суулгаагүй бол", "when not installed"),
      text: say(
        "App эрхээ зарлахад л хангалттай — шалгалтыг платформ хийнэ. Цэсэнд хэн юу харахыг RBAC шийднэ, суулгаагүй эсвэл унтраасан аппын зам хаалттай.",
        "An app only declares its permissions; the platform does the checking. RBAC decides who sees what in the menu, and an app that is not installed or is switched off has its routes closed.",
      ),
      tags: [
        say("App эрхээ зарлана", "Apps declare permissions"),
        say("Цэс RBAC-аар", "Menus by RBAC"),
        say("Байгууллага бүрээр", "Per organisation"),
      ],
    },
    {
      tone: "teal",
      icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 17c1.5-2 2.5 0 4-1.5s2-2 3-.5",
      title: say("Тоон гарын үсэг", "Digital signatures"),
      code: "nexus.Signer",
      metric: "PIN2",
      label: say("баталгаажсан", "qualified"),
      text: say(
        "App баримтаа өгөхөд л PDF-д PAdES гарын үсэг зурагдана. eID-ээр зурсан нь хуулийн баталгаажсан хүчинтэй, байгууллагын нэрийн өмнөөс HSM рэйл бас бий.",
        "An app hands over its document and the PDF is signed in PAdES. A signature made with eID is legally qualified; there is also an HSM rail for signing on the organisation's behalf.",
      ),
      tags: ["PAdES", "eID · HSM", say("Нэг баримтын сан", "One document store")],
    },
    {
      tone: "violet",
      icon: I.sparkle,
      title: say("AI туслах", "AI assistant"),
      code: say("Олон LLM провайдер", "Several LLM providers"),
      metric: "5",
      label: say("провайдер", "providers"),
      text: say(
        "Gemini, OpenAI, Anthropic Claude, DeepSeek, Qwen — оператор сонгоно. Туслах нь app-ын бүртгэсэн хэрэгслийг (function calling) дуудаж бодит өгөгдлөөр хариулна.",
        "Gemini, OpenAI, Anthropic Claude, DeepSeek or Qwen — the operator chooses. The assistant calls the tools apps register (function calling) and answers from real data.",
      ),
      tags: [say("Чат ба хэрэгсэл", "Chat and tools"), say("Яриа ↔ текст", "Speech ↔ text"), say("Орчуулга", "Translation")],
    },
    {
      tone: "red",
      icon: I.chart,
      title: say("Тайлан", "Reports"),
      code: "nexus.RegisterReport",
      metric: say("30 сек", "30 s"),
      label: say("query тааз", "query ceiling"),
      text: say(
        "App тайлангаа зарлана, хөдөлгүүр ажиллуулна, хуваарьтай илгээж экспортлоно. Нэг удаан тайлан бусад хүсэлтийг хүлээлгэхгүй.",
        "An app declares its reports; the engine runs them, sends them on a schedule and exports them. One slow report never keeps other requests waiting.",
      ),
      tags: [
        say("Хуваарь", "Schedules"),
        say("Экспорт ба хүргэлт", "Export and delivery"),
        say("Байгууллага хооронд", "Across organisations"),
      ],
    },
    {
      tone: "sky",
      icon: I.pulse,
      title: say("Хяналт", "Monitoring"),
      code: "OTel · Grafana",
      metric: "6",
      label: say("сэрэмжлүүлэг", "alert groups"),
      text: say(
        "Метрик, лог, trace — app нэмэлт код бичихгүй. Удаан цэг бүр тухайн хүсэлтийн trace руу нээгдэнэ. API, дэд бүтэц, консол, гадаад систем, нөөц, хяналт өөрөө унтарвал дуугарна.",
        "Metrics, logs and traces with no extra code in the app. Every slow point opens onto that request's trace. It sounds when the API, the infrastructure, the console, an outside system, the backups or monitoring itself goes down.",
      ),
      tags: ["Exemplar → trace", say("Loki лог", "Loki logs"), "Alertmanager"],
    },
    {
      tone: "amber",
      icon: I.bank,
      title: say("Төр ба төлбөр", "Government and payments"),
      code: say("Төрийн гарц · Төлбөр", "Gateway · Payments"),
      metric: "4",
      label: say("холболт", "connectors"),
      text: say(
        "Төрийн гарц, Төлбөрийн гарц, Webhook, захиалгат REST — оператор нэг удаа тохируулна, түлхүүрийг цөм битүүмжилнэ.",
        "The government gateway, the payment gateway, webhooks and custom REST — the operator configures each once, and the core seals the keys.",
      ),
      tags: [say("Төрийн гарц", "Government gateway"), say("Төлбөр", "Payments"), "Webhook · REST"],
    },
  ];
  return (
    <section className="lx-s" aria-labelledby="lx-core-title">
      <div className="lx-center">
        <Tag>{say("ЦӨМД БЭЛЭН", "READY IN THE CORE")}</Tag>
        <h2 className="lx-h2" id="lx-core-title">
          {say("Цөмд бэлэн ", "Six large capabilities, ")}
          <em>{say("зургаан том чадвар", "ready in the core")}</em>
        </h2>
        <p className="lx-p">
          {say(
            "Апп бүр эдгээрийг дахин бичихгүй — Nexus-ээс шууд авна.",
            "No app writes these again; each takes them straight from Nexus.",
          )}
        </p>
      </div>
      <div className="lx-grid lx-grid--even" style={min("360px")}>
        {caps.map((cap) => (
          <div key={cap.code} className={`lx-box lx-box--flush t-${cap.tone}`}>
            <div className="lx-cap__head">
              <span className="lx-headrow">
                <span className="lx-icon lx-icon--lg lx-icon--lift">
                  <Glyph d={cap.icon} size={26} />
                </span>
                <span>
                  <b className="lx-b18">{cap.title}</b>
                  <span className="lx-mono lx-ink lx-clip">{cap.code}</span>
                </span>
              </span>
              <span className="lx-cap__metric">
                <b className="lx-ink">{cap.metric}</b>
                <span>{cap.label}</span>
              </span>
            </div>
            <div className="lx-cap__body">
              <p className="lx-body15">{cap.text}</p>
              <span className="lx-wrap lx-push">
                {cap.tags.map((tag) => (
                  <span key={tag} className="lx-chip">
                    {tag}
                  </span>
                ))}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
