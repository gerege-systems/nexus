"use client";

import { Tag, useSay, type Tone } from "@/shared/landing-kit";

/** Writing an app: the contract, the distribution, the catalogue (pkg/nexus). */
export default function Developers() {
  const say = useSay();
  const steps: { tone: Tone; title: string; note: string; code: string[] }[] = [
    {
      tone: "violet",
      title: say("Гэрээгээ хэрэгжүүл", "Implement the contract"),
      note: say("App юу болохоо өөрөө зарлана", "An app declares what it is"),
      code: ["ID()", "Permissions()", "Menus()", "RegisterRoutes()"],
    },
    {
      tone: "blue",
      title: say("Distribution-д угсар", "Assemble a distribution"),
      note: say("Компиляцын үеийн бүртгэл — нэг бинарь", "Registered at compile time — one binary"),
      code: ["nexus.Register", "host.Run()", "go get …@vX.Y.Z"],
    },
    {
      tone: "teal",
      title: say("Каталогоор суулга", "Install through the catalogue"),
      note: say("Байгууллага суулгах хүртэл зам нь 403", "Its routes answer 403 until an organisation installs it"),
      code: ["catalog/apps.json", "Ed25519", "App Store"],
    },
  ];
  const sdk: [Tone, string][] = [
    ["violet", "RegisterReport"],
    ["violet", "AI tools"],
    ["blue", "JobRunner"],
    ["blue", "nexus.Signer"],
    ["teal", "PublicRead"],
    ["teal", "PersonApp"],
    ["amber", "pkg/nexustest"],
  ];
  const facts: [Tone, string, string][] = [
    ["violet", say("3 мөр", "3 lines"), say("main.go-д хангалттай", "are enough in main.go")],
    ["blue", "api.txt", say("SDK гадаргуу snapshot-оор түгжигдсэн", "The SDK surface, locked by a snapshot")],
    ["teal", "dbguard", say("nexustest — production-той ижил", "nexustest — the same as production")],
  ];
  return (
    <section className="lx-s lx-s--split" id="developers" aria-labelledby="lx-developers-title">
      <div className="lx-col" style={{ flex: "1 1 480px" }}>
        <Tag tone="violet">{say("ХӨГЖҮҮЛЭГЧИДЭД", "FOR DEVELOPERS")}</Tag>
        <h2 className="lx-h2 lx-h2--md" id="lx-developers-title">
          {say("App-аа бич —", "Write your app,")}
          <br />
          <em>{say("бусдыг нь платформ хийнэ", "the platform does the rest")}</em>
        </h2>
        <p className="lx-p">
          {say("Бизнесийн логикоо Go модуль болгоод ", "Make your business logic a Go module and implement the ")}
          <code className="lx-inline-code">pkg/nexus</code>
          {say(
            " гэрээг хэрэгжүүлнэ. Нэвтрэлт, эрх, цэс, суулгалт, аудит — платформынх.",
            " contract. Sign-in, permissions, menus, installation and audit are the platform's.",
          )}
        </p>
        <ol className="lx-devsteps">
          {steps.map((step, index) => (
            <li key={step.title} className={`lx-tint lx-tint--fade t-${step.tone}`}>
              <span className="lx-headrow lx-headrow--14">
                <span className="lx-num">{index + 1}</span>
                <span className="lx-stack">
                  <b className="lx-b16">{step.title}</b>
                  <span className="lx-body13">{step.note}</span>
                </span>
              </span>
              <span className="lx-wrap lx-devsteps__code">
                {step.code.map((code) => (
                  <span key={code} className="lx-chip lx-chip--white lx-chip--code lx-mono">
                    {code}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lx-col lx-col--12" style={{ flex: "1 1 480px" }}>
        <div className="lx-box lx-box--flush lx-editor">
          <div className="lx-editor__tabs lx-mono">
            <span className="lx-editor__tab">main.go</span>
            <span>pkg/nexus · Module</span>
          </div>
          <pre className="lx-editor__code">
            <span className="lx-kw">func</span> main() {"{"}
            {"\n"} mymodule.New(db) <span className="lx-cm">{say("// өөрөө nexus.Register дуудна", "// calls nexus.Register itself")}</span>
            {"\n"} host.Run(){"\n"}
            {"}"}
          </pre>
          <div className="lx-editor__rule" />
          <pre className="lx-editor__code">
            <span className="lx-kw">type</span> Module <span className="lx-kw">interface</span> {"{"}
            {"\n"} ID() <span className="lx-ty">string</span>
            {"\n"} Name() <span className="lx-ty">string</span>
            {"\n"} Version() <span className="lx-ty">string</span>
            {"\n"} Dependencies() []Dependency{"\n"} Permissions() []PermissionDefinition{"\n"} Menus() []MenuDefinition{"\n"}{" "}
            RegisterRoutes(r chi.Router, workspaceAuth …){"\n"}
            {"}"}
          </pre>
          <div className="lx-editor__foot">
            <b>{say("SDK-ээс:", "From the SDK:")}</b>
            {sdk.map(([tone, name]) => (
              <span key={name} className={`lx-chip lx-mono t-${tone}`}>
                {name}
              </span>
            ))}
          </div>
        </div>
        <div className="lx-tri lx-tri--fixed">
          {facts.map(([tone, big, note]) => (
            <span key={big} className={`lx-devfact t-${tone}`}>
              <b className="lx-ink">{big}</b>
              <span className="lx-body12">{note}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
