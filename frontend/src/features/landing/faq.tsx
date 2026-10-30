"use client";

import { useBrand } from "@/shared/brand-context";
import { Glyph, I, Tag, useSay, type Tone } from "@/shared/landing-kit";

/**
 * The questions left after reading the page, answered plainly.
 *
 * `<details name>` is the accordion: one open at a time, keyboard and screen
 * reader behaviour from the browser, and every answer in the HTML for a reader
 * without JavaScript.
 */
export default function Faq() {
  const say = useSay();
  const brand = useBrand();
  const questions: [Tone, string, string, string][] = [
    [
      "blue",
      "M12 3 3 8l9 5 9-5-9-5zM3 16l9 5 9-5M3 12l9 5 9-5",
      say("Nexus бол ERP юу?", "Is Nexus an ERP?"),
      say(
        "Үгүй. Nexus нь суурь: танилт, эрх, апп суулгах, гарын үсэг, тайлан, AI, хяналт. Бизнесийн аппууд (агуулах, нэхэмжлэл г.м.) тусдаа distribution-аар каталогоос ирнэ.",
        "No. Nexus is the foundation: identity, permissions, installing apps, signatures, reports, AI and monitoring. Business apps (stock, invoicing and so on) come from the catalogue in a separate distribution.",
      ),
    ],
    [
      "eid",
      I.fingerprint,
      say("Хэн нэвтэрч болох вэ?", "Who can sign in?"),
      say(
        "Платформ хаалттай. Урьдчилан бүртгэгдсэн эсвэл урилгатай хүн л нэвтэрнэ. Байгууллага элсэх QR-ээр ажилтнуудаа хүсэлт илгээлгэж болно.",
        "The platform is closed. Only people registered in advance or invited can sign in. An organisation can have its staff send a request through its join QR code.",
      ),
    ],
    [
      "teal",
      I.shield,
      say("Манай өгөгдөл бусад байгууллагаас хэрхэн тусгаарлагдах вэ?", "How is our data kept apart from other organisations'?"),
      say(
        "Query бүрийн tenant шүүлт дээр PostgreSQL-ийн RLS (dbguard) нэмэгдэнэ. Шүүлт мартагдсан ч өөр байгууллагын мөр буцахгүй.",
        "On top of the tenant filter in every query sits PostgreSQL row-level security (dbguard). Even when the filter is forgotten, no other organisation's rows come back.",
      ),
    ],
    [
      "violet",
      I.sparkle,
      say("Ямар AI ашигладаг вэ?", "Which AI does it use?"),
      say(
        "Оператор сонгоно: Gemini, OpenAI, Anthropic Claude, DeepSeek эсвэл Qwen. Яриа ↔ текст нь Gemini-ээр ажилладаг. Тоог app-ын бодит өгөгдлөөс авна — платформ зохиодоггүй.",
        "The operator chooses: Gemini, OpenAI, Anthropic Claude, DeepSeek or Qwen. Speech ↔ text runs on Gemini. Numbers come from the apps' real data; the platform does not make them up.",
      ),
    ],
    [
      "sky",
      I.link,
      say("Өөрийн системээ холбож болох уу?", "Can we connect our own systems?"),
      say(
        "Тийм. Nexus бол OAuth2/OIDC provider — клиент бүртгүүлж PKCE-тэй нэвтрүүлнэ. Эсвэл аппаа Mini app болгон бүрхүүл дотор ажиллуулна.",
        "Yes. Nexus is an OAuth2/OIDC provider: register a client and sign people in with PKCE. Or run your app inside the shell as a mini app.",
      ),
    ],
    [
      "amber",
      "M8.5 2h7A2.5 2.5 0 0 1 18 4.5v15a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 19.5v-15A2.5 2.5 0 0 1 8.5 2zM11 18h2",
      say("Утас, компьютер дээр апп бий юу?", "Are there phone and desktop apps?"),
      say(
        "macOS, iOS/iPadOS, Windows, Android — нэг web shell-ийг нэг bridge гэрээгээр савласан. Linux дээр PWA.",
        "macOS, iOS/iPadOS, Windows and Android: one web shell, packaged against one bridge contract. A PWA on Linux.",
      ),
    ],
    [
      "red",
      I.file,
      say("Гарын үсэг хуулийн хүчинтэй юу?", "Are the signatures legally binding?"),
      say(
        "eID Mongolia-ийн PIN2-оор зурсан тоон гарын үсэг нь баталгаажсан (qualified). HSM рэйл нь байгууллагын, энгийн хүчинтэй.",
        "A digital signature made with eID Mongolia's PIN2 is qualified. The HSM rail is the organisation's, and carries the weight of a simple signature.",
      ),
    ],
  ];
  return (
    <section className="lx-s lx-s--split" id="faq" aria-labelledby="lx-faq-title">
      <div className="lx-col" style={{ flex: "1 1 340px" }}>
        <Tag>{say("ТҮГЭЭМЭЛ АСУУЛТ", "QUESTIONS")}</Tag>
        <h2 className="lx-h2" id="lx-faq-title">
          {say("Шударга ", "Straight ")}
          <em>{say("хариултууд", "answers")}</em>
        </h2>
        <p className="lx-p">
          {say("Nexus юу хийдэг, юу хийдэггүйг нуухгүй.", "What Nexus does, and what it does not, without hiding either.")}
        </p>
        {/* Only a manual the deployment named (BRAND_DOCS_URL) — see SiteHeader. */}
        {brand.docsUrl ? (
          <a className="lx-linkcard t-violet lx-push" href={brand.docsUrl} target="_blank" rel="noopener noreferrer">
            <span className="lx-icon">
              <Glyph d={I.book} size={22} />
            </span>
            <span className="lx-stack lx-grow">
              <b className="lx-b15">{say("Дэлгэрэнгүй баримт", "The full documentation")}</b>
              <span className="lx-mono lx-ink">
                {new URL(brand.docsUrl).host} · {say("7 хэл", "7 languages")}
              </span>
            </span>
            <span className="lx-ink">
              <Glyph d={I.out} size={16} width={2.2} />
            </span>
          </a>
        ) : null}
      </div>
      <div className="lx-faq" style={{ flex: "2 1 600px" }}>
        {questions.map(([tone, icon, question, answer], index) => (
          <details key={question} name="lx-faq" open={index === 0} className={`t-${tone}`}>
            <summary>
              <span className="lx-icon lx-icon--xs lx-icon--soft">
                <Glyph d={icon} size={18} />
              </span>
              <span className="lx-grow">{question}</span>
              <span className="lx-faq__sign" aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
