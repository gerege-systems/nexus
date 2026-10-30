"use client";

import { Fragment } from "react";

import { Glyph, I, Tag, useSay } from "@/shared/landing-kit";

/** Signatures: the two rails behind nexus.Signer, side by side. */
export default function Signing() {
  const say = useSay();
  const rows: [string, string, string][] = [
    [
      say("Хувийн түлхүүр", "Private key"),
      say("Иргэний өөрийн төхөөрөмжид", "On the citizen's own device"),
      say("Сервер талын HSM-д", "In a server-side HSM"),
    ],
    [
      say("Иргэн юу хийх вэ", "What the citizen does"),
      say("PIN2-оор зөвшөөрнө", "Approves with PIN2"),
      say("Утас ба регистрээр нотолно", "Proves it by phone and registry number"),
    ],
    [say("Урсгал", "Flow"), say("Асинхрон — код тулгана", "Asynchronous — codes are matched"), say("Синхрон", "Synchronous")],
    [say("Хуулийн хүч", "Legal weight"), say("Баталгаажсан (qualified)", "Qualified"), say("Энгийн", "Simple")],
  ];
  const flow = [
    say("1 · Эхлүүлэх", "1 · Start"),
    say("2 · Код харуулах", "2 · Show the code"),
    say("3 · PIN2 зөвшөөрөх", "3 · Approve with PIN2"),
    say("4 · Гарын үсэгтэй PDF", "4 · A signed PDF"),
  ];
  return (
    <section className="lx-s" aria-labelledby="lx-signing-title">
      <div className="lx-headsplit">
        <div>
          <Tag tone="teal">{say("ГАРЫН ҮСЭГ", "SIGNATURES")}</Tag>
          <h2 className="lx-h2" id="lx-signing-title">
            {say("Хоёр рэйл,", "Two rails,")}
            <br />
            <em>{say("нэг баримтын сан", "one document store")}</em>
          </h2>
        </div>
        <p className="lx-p">
          {say("App ", "An app asks ")}
          <code className="lx-inline-code">nexus.Signer</code>
          {say(
            "-ээс асууна — аль рэйлээр зурахыг платформ мэднэ. Байгууллага HSM-ийг бодлогоосоо бүрмөсөн унтрааж болно.",
            ", and the platform knows which rail signs. An organisation can switch the HSM off entirely in its policy.",
          )}
        </p>
      </div>

      <div className="lx-row">
        <div className="lx-pdfwrap t-teal" style={{ flex: "1 1 340px" }}>
          <div className="lx-pdf" aria-hidden="true">
            <span className="lx-pdf__head">
              <b>{say("Гэрээ.pdf", "Contract.pdf")}</b>
              <span className="lx-chip lx-chip--tiny lx-mono">PAdES</span>
            </span>
            <i style={{ width: "70%" }} />
            <i />
            <i style={{ width: "92%" }} />
            <i style={{ width: "84%" }} />
            <span className="lx-pdf__sig t-teal">
              <span className="lx-pdf__dot">
                <Glyph d={I.tick} size={15} width={2.6} />
              </span>
              <span className="lx-stack">
                <b>{say("Тоон гарын үсэг · eID", "Digital signature · eID")}</b>
                <span>{say("Иргэн · PIN2 · баталгаажсан", "Citizen · PIN2 · qualified")}</span>
              </span>
            </span>
            <span className="lx-pdf__sig t-grey">
              <span className="lx-pdf__dot">
                <Glyph d={I.bank} size={15} width={2.2} />
              </span>
              <span className="lx-stack">
                <b>{say("Байгууллагын тамга · HSM", "Organisation seal · HSM")}</b>
                <span>{say("Сервер тал · энгийн", "Server side · simple")}</span>
              </span>
            </span>
          </div>
        </div>

        <div className="lx-box lx-box--flush lx-compare" style={{ flex: "2 1 560px" }}>
          <div className="lx-compare__row lx-compare__head">
            <span />
            <span className="t-teal">
              <span className="lx-chip lx-chip--solid lx-chip--tiny">{say("Анхдагч", "Default")}</span>
              <b className="lx-b17">eID Mongolia</b>
              <span className="lx-ink lx-b12">{say("Тоон гарын үсэг", "Digital signature")}</span>
            </span>
            <span>
              <span className="lx-chip lx-chip--grey lx-chip--tiny">{say("Байгууллагын", "Organisation's")}</span>
              <b className="lx-b17">Gerege eSign</b>
              <span className="lx-subtle lx-b12">{say("HSM тоног төхөөрөмж", "HSM hardware")}</span>
            </span>
          </div>
          {rows.map(([key, eid, hsm]) => (
            <div key={key} className="lx-compare__row">
              <span className="lx-compare__key">{key}</span>
              <span className="t-teal">{eid}</span>
              <span>{hsm}</span>
            </div>
          ))}
          <div className="lx-compare__flow t-teal">
            <b>{say("eID урсгал:", "eID flow:")}</b>
            {flow.map((step, index) => (
              <Fragment key={step}>
                {index > 0 && (
                  <span className="lx-chain__to" aria-hidden="true">
                    →
                  </span>
                )}
                <span className={`lx-chip ${index === flow.length - 1 ? "lx-chip--solid" : "lx-chip--white"}`}>{step}</span>
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
