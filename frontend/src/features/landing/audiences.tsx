"use client";

import { Glyph, I, Tag, useSay, type Tone, min } from "@/shared/landing-kit";

/** Who the platform is for: the four people who meet it, and where each does. */
export default function Audiences() {
  const say = useSay();
  const cards: { tone: Tone; icon: string; where: string; title: string; text: string; points: string[] }[] = [
    {
      tone: "blue",
      icon: I.building,
      where: "/organisation",
      title: say("Байгууллагад", "For organisations"),
      text: say(
        "Ажилтан, эрх, апп, баримтаа нэг газраас. Өгөгдөл тань бусад байгууллагаас хоёр давхар ханаар тусгаарлагдана.",
        "Staff, permissions, apps and documents from one place. Your data is kept apart from every other organisation's by two walls.",
      ),
      points: [
        say("Үүрэгт суурилсан эрх", "Role-based permissions"),
        say("Элсэх QR ба урилга", "Join QR and invitations"),
        say("Апп суулгах, хасах", "Install and remove apps"),
      ],
    },
    {
      tone: "teal",
      icon: I.person,
      where: "/account",
      title: say("Хувь хүнд", "For people"),
      text: say(
        "Нэг нэвтрэлт, олон байгууллага. Танд ирсэн зүйлс, хүсэлтүүд, хувийн аппууд — нэг дор.",
        "One sign-in, many organisations. What was sent to you, your requests and your own apps, in one place.",
      ),
      points: [
        say("eID Mongolia-аар нэвтрэх", "Sign in with eID Mongolia"),
        say("Байгууллага хооронд шилжих", "Switch between organisations"),
        say("Хувийн апп суулгах", "Install personal apps"),
      ],
    },
    {
      tone: "violet",
      icon: I.code,
      where: "pkg/nexus",
      title: say("Хөгжүүлэгчид", "For developers"),
      text: say(
        "Бизнесийн логикоо бич. Нэвтрэлт, эрх, цэс, миграц, тайлан, AI хэрэгслийг платформоос авна.",
        "Write your business logic. Sign-in, permissions, menus, migrations, reports and AI tools come from the platform.",
      ),
      points: [
        say("Go модулийн SDK", "A Go module SDK"),
        say("OIDC клиент ба Mini app", "OIDC clients and mini apps"),
        say("nexustest тестийн багц", "The nexustest kit"),
      ],
    },
    {
      tone: "amber",
      icon: I.shield,
      where: "admin.nexus",
      title: say("Операторт", "For operators"),
      text: say(
        "Суулгацыг тусдаа, хоёр хүчин зүйлтэй консолоос удирдана. Консолын үйлдэл бүр бүртгэгдэнэ.",
        "Run the installation from a separate console with two factors. Every console action is recorded.",
      ),
      points: [
        say("Байгууллагын мөчлөг", "Organisation lifecycle"),
        say("Квот, flag, зарлал", "Quotas, flags, announcements"),
        say("Нөөц ба deploy", "Backups and deploys"),
      ],
    },
  ];
  return (
    <section className="lx-s" aria-labelledby="lx-audiences-title">
      <div className="lx-center">
        <Tag>{say("ХЭНД ЗОРИУЛСАН", "WHO IT IS FOR")}</Tag>
        <h2 className="lx-h2" id="lx-audiences-title">
          {say("Нэг платформ — ", "One platform, ")}
          <em>{say("дөрвөн өнцгөөс", "four ways in")}</em>
        </h2>
      </div>
      <div className="lx-grid lx-grid--even" style={min("270px")}>
        {cards.map((card) => (
          <div key={card.where} className={`lx-box lx-box--flush t-${card.tone}`}>
            <div className="lx-aud__top">
              <span className="lx-aud__row">
                <span className="lx-icon lx-icon--lift">
                  <Glyph d={card.icon} size={24} />
                </span>
                <span className="lx-chip lx-chip--white lx-mono">{card.where}</span>
              </span>
              <h3 className="lx-h3">{card.title}</h3>
              <p className="lx-body14">{card.text}</p>
            </div>
            <ul className="lx-aud__points">
              {card.points.map((point) => (
                <li key={point}>
                  <span className="lx-tick lx-tick--soft" aria-hidden="true">
                    <Glyph d={I.tick} size={13} width={3} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
