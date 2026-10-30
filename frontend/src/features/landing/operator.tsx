"use client";

import { Glyph, I, Tag, useSay, type Tone } from "@/shared/landing-kit";

/** The operator console: a separate door, four roles, and who may do what. */
export default function Operator() {
  const say = useSay();
  const doors: [Tone, string, string, string][] = [
    [
      "amber",
      "M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
      say("Тусдаа хаалга", "A door of its own"),
      say("admin.nexus.gerege.net · cp_session · 8 цаг", "admin.nexus.gerege.net · cp_session · 8 hours"),
    ],
    [
      "blue",
      "M8.5 2h7A2.5 2.5 0 0 1 18 4.5v15a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 19.5v-15A2.5 2.5 0 0 1 8.5 2zM9 8h6M9 12h6M11 18h2",
      say("Хоёр дахь хүчин зүйл заавал", "A second factor, always"),
      say("TOTP — нууц үг дангаараа хангалтгүй", "TOTP — a password alone is not enough"),
    ],
    [
      "violet",
      I.eye,
      say("Impersonation — хяналттай", "Impersonation, under control"),
      say("Шалтгаантай, хугацаа хязгаартай, бүртгэгдэнэ", "With a reason, for a limited time, and recorded"),
    ],
  ];
  const duties = [
    say("Байгууллагын мөчлөг", "Organisation lifecycle"),
    say("Квот ба хэмжилт", "Quotas and metering"),
    "Feature flag",
    say("Зарлал", "Announcements"),
    say("Нөөц ба deploy", "Backups and deploys"),
    say("Холболтууд", "Connectors"),
  ];
  const roles: { name: string; tone: Tone; icon: string; count: string; text: string }[] = [
    {
      name: "superadmin",
      tone: "red",
      icon: "M2 18h20M4 18l-1-10 5 4 4-7 4 7 5-4-1 10",
      count: say("бүх чадвар", "every capability"),
      text: say(
        "Устгал, deploy, операторын бүртгэл. Устгал 30 хоногийн дараа хэрэгжинэ — тэр хооронд нэг товчоор буцна.",
        "Deletion, deploys, operator accounts. A deletion takes effect after 30 days, and one button undoes it until then.",
      ),
    },
    {
      name: "operator",
      tone: "amber",
      icon: I.building,
      count: say("10 чадвар", "10 capabilities"),
      text: say(
        "Байгууллага үүсгэх, түр зогсоох, квот, тохиргоо, flag, зарлал.",
        "Creating and suspending organisations, quotas, settings, flags, announcements.",
      ),
    },
    {
      name: "support",
      tone: "teal",
      icon: "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z",
      count: say("4 чадвар", "4 capabilities"),
      text: say(
        "Байгууллагын дотор харж туслана — үүсгэж, устгаж чадахгүй.",
        "Looks inside an organisation to help; cannot create or delete.",
      ),
    },
    {
      name: "auditor",
      tone: "violet",
      icon: I.eye,
      count: say("3 чадвар", "3 capabilities"),
      text: say(
        "Бүгдийг уншина, юу ч өөрчилж чадахгүй. Платформыг шалгагч.",
        "Reads everything, changes nothing. The platform's inspector.",
      ),
    },
  ];
  const matrix: [string, number[]][] = [
    [say("Аудит унших", "Read the audit trail"), [1, 1, 1, 1]],
    [say("Байгууллага үүсгэх · зогсоох", "Create · suspend organisations"), [1, 1, 0, 0]],
    [say("Квот · тохиргоо · flag", "Quotas · settings · flags"), [1, 1, 0, 0]],
    [say("Дотор нь харж туслах", "Look inside to help"), [1, 1, 1, 0]],
    ["Impersonation", [1, 0, 1, 0]],
    [say("Устгах · deploy", "Delete · deploy"), [1, 0, 0, 0]],
  ];
  const yes = say("тийм", "yes"),
    no = say("үгүй", "no");
  return (
    <section className="lx-s lx-s--band" id="operator" aria-labelledby="lx-operator-title">
      <div className="lx-band lx-band--row t-amber">
        <div className="lx-col" style={{ flex: "1 1 380px" }}>
          <Tag tone="amber" card>
            {say("ОПЕРАТОРЫН КОНСОЛ", "THE OPERATOR CONSOLE")}
          </Tag>
          <h2 className="lx-h2" id="lx-operator-title">
            {say("Суулгацыг удирдах", "Running the installation")}
            <br />
            <em>{say("тусдаа ертөнц", "is a world of its own")}</em>
          </h2>
          <p className="lx-p">
            {say(
              "Байгууллага, квот, тохиргоо, нөөц, deploy — нэг консолоос. Хэрэглэгчийн нэвтрэлтээс бүрэн тусдаа.",
              "Organisations, quotas, settings, backups and deploys, from one console, entirely apart from the users' sign-in.",
            )}
          </p>
          <div className="lx-stack lx-stack--10">
            {doors.map(([tone, icon, title, note]) => (
              <div key={title} className={`lx-door t-${tone}`}>
                <span className="lx-icon lx-icon--xs lx-icon--soft">
                  <Glyph d={icon} size={18} />
                </span>
                <span className="lx-stack">
                  <b className="lx-b14">{title}</b>
                  <span className="lx-body13">{note}</span>
                </span>
              </div>
            ))}
          </div>
          <span className="lx-wrap">
            {duties.map((duty) => (
              <span key={duty} className="lx-chip">
                {duty}
              </span>
            ))}
          </span>
        </div>

        <div className="lx-col lx-col--12" style={{ flex: "1 1 520px" }}>
          <div className="lx-grid2">
            {roles.map((role) => (
              <div key={role.name} className={`lx-role t-${role.tone}`}>
                <span className="lx-spread">
                  <span className="lx-wrap">
                    <span className="lx-icon lx-icon--xs">
                      <Glyph d={role.icon} size={18} />
                    </span>
                    <b className="lx-mono lx-b15">{role.name}</b>
                  </span>
                  <span className="lx-chip lx-chip--tiny lx-chip--flat">{role.count}</span>
                </span>
                <span className="lx-body13">{role.text}</span>
              </div>
            ))}
          </div>
          <div className="lx-matrix-wrap">
            <table className="lx-matrix">
              <thead>
                <tr>
                  <th scope="col">{say("Чадвар", "Capability")}</th>
                  {roles.map((role) => (
                    <th key={role.name} scope="col">
                      {role.name.replace("superadmin", "super")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map(([name, cells]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {cells.map((on, index) => (
                      <td key={index}>
                        <i className={on ? "on" : undefined} title={on ? yes : no} aria-label={on ? yes : no} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <span className="lx-body13 lx-subtle">
            {say(
              "4 үүрэг · 15 чадвар · нэг хүснэгт — шат биш, үүрэг бүр өөр хариуцлагатай.",
              "4 roles · 15 capabilities · one table. Not a ladder: each role answers for something different.",
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
