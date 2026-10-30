"use client";

import { Fragment } from "react";

import { Glyph, I, Tag, useSay, type Tone, min } from "@/shared/landing-kit";

/**
 * The app store: an empty core, and how an app reaches it — a signed
 * catalogue and three places to install.
 */
export default function Applications() {
  const say = useSay();
  const steps: [Tone, string, string, string][] = [
    ["violet", I.code, say("Go модуль", "A Go module"), say("Distribution репод", "In a distribution repository")],
    [
      "amber",
      I.shieldTick,
      say("Ed25519 гарын үсэг", "Ed25519 signature"),
      say("Алсын каталог баталгаатай", "The remote catalogue is verified"),
    ],
    [
      "sky",
      I.refresh,
      say("Каталог sync", "Catalogue sync"),
      say("Кэш fallback · гар ба ар тал", "Cached fallback · by hand or in the background"),
    ],
    ["blue", I.download, say("Суулгалт", "Installation"), say("Гурван түвшний аль нэгэнд", "At one of three levels")],
  ];
  const tiers: [Tone, string, string, string, string, string, string][] = [
    [
      "amber",
      I.shield,
      say("01 · КОНСОЛ", "01 · CONSOLE"),
      say("Платформын хэмжээнд", "Platform-wide"),
      say("Оператор нэг удаа суулгаж, бүх суулгацад үйлчилнэ.", "The operator installs it once and it serves the whole installation."),
      say("оператор", "the operator"),
      "console_apps",
    ],
    [
      "blue",
      I.building,
      say("02 · БАЙГУУЛЛАГА", "02 · ORGANISATION"),
      say("Байгууллага бүрт тусдаа", "Per organisation"),
      say("Админ суулгана. Цэсэнд хэн юу харахыг RBAC шийднэ.", "An admin installs it. RBAC decides who sees what in the menu."),
      say("админ", "an admin"),
      "app_installations",
    ],
    [
      "teal",
      I.person,
      say("03 · ХУВЬ ХҮН", "03 · PERSON"),
      say("Хүн өөртөө", "For oneself"),
      say(
        "/account/apps-аас хувийн аппаа суулгаж, аль ч байгууллагаас гадуур ашиглана.",
        "A person installs their own apps from /account/apps and uses them outside any organisation.",
      ),
      say("хүн өөрөө", "the person"),
      "person_app_installations",
    ],
  ];
  return (
    <section className="lx-s" id="applications" aria-labelledby="lx-apps-title">
      <div className="lx-headsplit">
        <div>
          <Tag>APP STORE</Tag>
          <h2 className="lx-h2" id="lx-apps-title">
            {say("Хоосон цөм.", "An empty core.")}
            <br />
            <em>{say("Хэрэгтэй апп нь каталогоос ирнэ.", "The apps you need come from the catalogue.")}</em>
          </h2>
        </div>
        <p className="lx-p">
          {say(
            "Nexus бизнесийн аппгүйгээр ачаалдаг. Апп бүр гарын үсэгтэй каталогоор ирж, хэрэгтэй газраа л суулгагдана. Суулгаагүй аппын зам 403 буцаана.",
            "Nexus boots without a single business app. Each one arrives through a signed catalogue and is installed only where it is needed. An app that is not installed answers 403.",
          )}
        </p>
      </div>

      <ol className="lx-pipe">
        {steps.map(([tone, icon, title, note], index) => (
          <Fragment key={title}>
            {index > 0 && (
              <li className="lx-pipe__to" aria-hidden="true">
                →
              </li>
            )}
            <li className={`t-${tone}${index === steps.length - 1 ? " lx-pipe--end" : ""}`}>
              <span className="lx-icon lx-icon--sm lx-icon--soft">
                <Glyph d={icon} size={20} />
              </span>
              <span className="lx-stack">
                <b className="lx-b14">{title}</b>
                <span className="lx-body12">{note}</span>
              </span>
            </li>
          </Fragment>
        ))}
      </ol>

      <div className="lx-grid" style={min("300px")}>
        {tiers.map(([tone, icon, kicker, title, text, who, table]) => (
          <div key={table} className={`lx-tint lx-tint--24 t-${tone}`}>
            <span className="lx-headrow">
              <span className="lx-icon">
                <Glyph d={icon} size={22} />
              </span>
              <span>
                <span className="lx-mono lx-ink">{kicker}</span>
                <b className="lx-b18">{title}</b>
              </span>
            </span>
            <span className="lx-body14">{text}</span>
            <span className="lx-tier__foot">
              <span>
                {say("Суулгадаг: ", "Installed by: ")}
                <b>{who}</b>
              </span>
              <span className="lx-mono lx-ink">{table}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
