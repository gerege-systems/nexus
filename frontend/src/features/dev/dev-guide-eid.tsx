"use client";

import type { ReactNode } from "react";

import { I, useSay } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import { CardGrid, Code, Facts, MainAction, PageBody, PageFoot, PageHead, Section, Steps } from "@/features/dev/developer-site";

/**
 * /dev/eid — what the e-ID CA offers a relying party, how to apply for it on
 * /dev/ca, and the sign-in and signing ceremonies it opens. Read from
 * docs/systems/DEVELOPER.md, docs/systems/EID.md, docs/SIGNING.md and the
 * rp-applications code (internal/workspace/person/rpapplication.go).
 */

const prose = "max-w-[760px] text-[15px] leading-relaxed text-muted";
const mono = "font-mono text-[13px] text-foreground";

export default function DevGuideEid() {
  const say = useSay();
  const { eid } = useBrand();
  const c = (text: string) => <code className={mono}>{text}</code>;
  // say() takes strings; this is its twin for text with code in it.
  const mn = say("mn", "en") === "mn";
  const pick = (mnText: ReactNode, enText: ReactNode) => (mn ? mnText : enText);

  // The same list /dev/docs gives (app/dev/docs/page.tsx).
  const sdks: [string, string][] = [
    ["iOS SDK (Swift)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/ios/ios-sdk"],
    ["Android SDK (Kotlin)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/android/android-sdk"],
    [`${eid.caName} API (v3)`, `https://${eid.host}/.well-known/eid`],
    ["Gerege wallet (iOS / Android)", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-mobile"],
    ["Gerege desktop", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-desktop"],
  ];

  const fields: [ReactNode, ReactNode][] = [
    ["org_name", say("Байгууллагын нэр — заавал", "Organisation name — required")],
    ["org_register", say("Байгууллагын регистрийн дугаар — заавал", "Registration number — required")],
    ["contact_name", say("Холбоо барих хүн — заавал", "Contact person — required")],
    ["contact_email", say("И-мэйл — заавал, хаяг эсэхийг шалгана", "E-mail — required, checked to be an address")],
    ["contact_phone · website", say("Утас, вэб сайт — сонголт", "Phone, website — optional")],
    [
      "purpose",
      pick(
        <>
          {c("AUTH")}, {c("SIGN")} эсвэл {c("AUTH,SIGN")}
        </>,
        <>
          {c("AUTH")}, {c("SIGN")} or {c("AUTH,SIGN")}
        </>,
      ),
    ],
    ["callback_hosts", say("App2App буцах host-ууд, таслалаар — сонголт", "App2App callback hosts, comma-separated — optional")],
    ["cert_subject", say("mTLS клиент сертификатын subject — сонголт", "mTLS client certificate subject — optional")],
    ["note", say("Тайлбар — сонголт", "Note — optional")],
  ];

  return (
    <PageBody>
      <PageHead
        eyebrow={say("Заавар · e-ID", "Guide · e-ID")}
        title={
          <>
            {say("Иргэнийг ", "Authenticate and collect signatures with ")}
            <span>{eid.name}</span>
            {say("-ээр таниж, гарын үсэг зуруулах", "")}
          </>
        }
        lead={say(
          `Таны байгууллага ${eid.caName}-д итгэмжлэгдсэн тал (RP) болж бүртгэгдэнэ. Өргөдлөө энэ сайтын /dev/ca-аас өгч, төлвийг нь тэндээс харна.`,
          `Your organisation registers with the ${eid.caName} as a relying party (RP). File the application from /dev/ca on this site and follow its status there.`,
        )}
      />

      <Section
        id="offer"
        eyebrow={say("Юу авах вэ", "What you get")}
        title={say("AUTH ба SIGN", "AUTH and SIGN")}
        lead={say(
          `RP API нь https://${eid.host} дээр. Юу хүсэхээ өргөдлийн «Зорилго»-д сонгоно.`,
          `The RP API lives at https://${eid.host}. Pick what you need in the application's “Purpose”.`,
        )}
      >
        <CardGrid
          items={[
            {
              tone: "eid",
              icon: I.fingerprint,
              title: "AUTH",
              tag: "purpose: AUTH",
              text: say(
                `Иргэнийг ${eid.name} сертификатаар шууд баталгаажуулна.`,
                `Authenticates a citizen directly with their ${eid.name} certificate.`,
              ),
            },
            {
              tone: "amber",
              icon: I.file,
              title: "SIGN",
              tag: "purpose: SIGN",
              text: say(
                "PDF-д болон digest-д баталгаажсан (qualified) тоон гарын үсэг зуруулна.",
                "Has a PDF or a digest signed with a qualified digital signature.",
              ),
            },
            {
              tone: "blue",
              icon: I.link,
              title: "App2App",
              tag: "callback_hosts",
              text: say(
                `Мобайл аппаас ${eid.name} апп руу шилжиж буцна.`,
                `Switches from your mobile app to the ${eid.name} app and back.`,
              ),
            },
            {
              tone: "violet",
              icon: I.lock,
              title: "mTLS",
              tag: "cert_subject",
              text: say(
                "CA RP-д mTLS шаардсан бол API-г клиент сертификатаар дуудна.",
                "If the CA requires mTLS for your RP, you call the API with a client certificate.",
              ),
            },
          ]}
        />
      </Section>

      <Section
        id="apply"
        eyebrow={say("Өргөдөл", "Apply")}
        title={say("/dev/ca дээр өргөдөл өгөх", "Apply on /dev/ca")}
        lead={say(
          "Өргөдөл байгууллагынх биш, нэвтэрсэн хүнийх: өөрийнхөө өргөдлүүдийг л харна.",
          "An application belongs to the signed-in person, not an organisation: you see only your own.",
        )}
      >
        <Steps
          items={[
            { title: say("Нэвтрэх", "Sign in"), text: say("Хөгжүүлэгчийн консол руу орно.", "Open the developer console.") },
            {
              title: say("Маягт бөглөх", "Fill the form"),
              text: say("Байгууллага, холбоо барих хүн, зорилго.", "Organisation, contact, purpose."),
            },
            {
              title: say("Илгээх", "Submit"),
              text: pick(<>Хариунд өргөдлийн дугаар {c("RP-XXXXXXXXXX")}.</>, <>You get a reference, {c("RP-XXXXXXXXXX")}.</>),
            },
            {
              title: say("Шийдвэр хүлээх", "Await the decision"),
              text: say("Төлөв ба хянагчийн тэмдэглэл «Миний өргөдлүүд»-д.", "Status and reviewer's note under “My applications”."),
            },
          ]}
        />
        <div className="mt-4">
          <Facts rows={fields} />
        </div>
        <div className="mt-4">
          <Code
            label="POST /api/v1/me/rp-applications"
            code={`{
  "org_name": "…", "org_register": "…",
  "contact_name": "…", "contact_email": "dev@example.mn",
  "purpose": "AUTH,SIGN",
  "callback_hosts": "app.example.mn, myapp://"
}`}
          />
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <MainAction />
        </div>
      </Section>

      <Section
        id="review"
        eyebrow={say("Хяналт", "Review")}
        title={say("Төлөв, хязгаар, юу авах вэ", "States, limits, what you receive")}
        lead={say(
          "Өргөдлийг платформын оператор консолынхоо «Ирсэн» хайрцгаас нээж нэг удаа шийднэ. Шийдвэр бүр аудитад бичигдэнэ.",
          "A platform operator opens the application from the console's inbox and decides it once. Every decision is audited.",
        )}
      >
        <Facts
          rows={[
            [
              "PENDING",
              say("Хянаж байна. Нэг хүн зэрэг 10 хүртэл; 11 дэх нь 429.", "In review. Up to 10 at once per person; the 11th gets 429."),
            ],
            ["APPROVED", say("Батлагдсан. Хянасан огноо, тэмдэглэлтэй.", "Approved, with the review date and note.")],
            ["REJECTED", say("Татгалзсан. Шалтгаан нь хянагчийн тэмдэглэлд.", "Rejected. The reason is in the reviewer's note.")],
            [
              say("Хэн хянах", "Who reviews"),
              pick(
                <>
                  Операторын консол: «RP өргөдөл» ({c("/cp/rp-applications")}), «Ирсэн» ({c("/cp/inbox")})-ээс нээгдэнэ.
                </>,
                <>
                  The operator console: “RP applications” ({c("/cp/rp-applications")}), opened from the inbox ({c("/cp/inbox")}).
                </>,
              ),
            ],
            [
              say("Юу авах", "What you receive"),
              say(
                "Дугаар, төлөв, хянагчийн тэмдэглэл. Энэ нь сертификат гаргаж өгдөггүй — CA талд RP-г бүртгэх нь тусдаа алхам.",
                "A reference, a status and the reviewer's note. It issues no certificate — registering the RP on the CA's side is a separate step.",
              ),
            ],
          ]}
        />
      </Section>

      <Section
        id="sign-in"
        eyebrow={say("Нэвтрэлт", "Sign-in")}
        title={say("Нэвтрэх замууд", "Sign-in paths")}
        lead={say(
          `Протокол — ${eid.name} v3 (Smart-ID-тэй нийцтэй). RP дуудлага бүрт өөрийгөө relyingPartyUUID-аар нэрлэж, нууцаа Bearer-ээр илгээнэ.`,
          `The protocol is ${eid.name} v3 (Smart-ID compatible). Each RP call names itself with relyingPartyUUID and sends its secret as a Bearer token.`,
        )}
      >
        <Facts
          rows={[
            [
              "QR",
              say("Өөр төхөөрөмж: дэлгэц QR харуулж, иргэн утсаараа уншуулна.", "Another device: the screen shows a QR the citizen scans."),
            ],
            [
              "Web2App",
              say(`Утасны хөтөч ${eid.name} апп нээж, апп буцаана.`, `The phone's browser opens the ${eid.name} app, which returns.`),
            ],
            ["App2App", say(`Native апп ${eid.name} апп руу шилжээд буцна.`, `A native app switches to the ${eid.name} app and back.`)],
            [
              "Push",
              say(
                `Регистрийн дугаараар: ${eid.name} тэр иргэний төхөөрөмж рүү хүсэлт илгээнэ.`,
                `By register number: ${eid.name} sends the request to that citizen's device.`,
              ),
            ],
            [
              "device link v3",
              say(
                "Холбоос бүр HMAC-SHA256 authCode-той, QR нь elapsedSeconds-тэй тул хуулбар нь секундын дотор хуучирна. CA зөвхөн v3 холбоос нээдэг.",
                "Every link carries an HMAC-SHA256 authCode and the QR its elapsedSeconds, so a copy goes stale within a second. The CA opens only v3 links.",
              ),
            ],
          ]}
        />
        <div className="mt-4">
          <Code
            label={`https://${eid.host}`}
            code={`POST /authentication/device-link/anonymous            QR / same-device
POST /authentication/notification/etsi/PNOMN-{civil}  push by register number
GET  /session/{id}?timeoutMs=25000                    long-poll
POST /signature/notification/etsi/{PNOMN-…}           digest signature`}
          />
        </div>
      </Section>

      <Section
        id="signing"
        eyebrow={say("Гарын үсэг", "Signing")}
        title={say("PAdES — баримт серверээс гарахгүй", "PAdES — the document stays on your server")}
        lead={say(
          `PDF ${eid.name}-д очихгүй: баримтыг өөрөө угсарч, иргэний утас зөвхөн 32 байт DTBS (hash)-ийг PIN2-оор зурна.`,
          `The PDF never goes to ${eid.name}: you assemble the document yourself and the citizen's phone signs only the 32-byte DTBS (a hash) with PIN2.`,
        )}
      >
        <Steps
          items={[
            {
              title: say("Гэрчилгээ сонгох", "Certificate choice"),
              text: say("Иргэний утсанд гарын үсгийн гэрчилгээ сонгуулна (PIN-гүй).", "The citizen picks a signing certificate (no PIN)."),
            },
            {
              title: "pades.Prepare",
              text: say(
                "Тэр гэрчилгээгээр DTBS бэлдэж, ЯГ тэр төхөөрөмж рүү PIN2-оор.",
                "Build the DTBS with it; send it to that same device for PIN2.",
              ),
            },
            {
              title: say("Шалгах", "Verify"),
              text: say(
                "Гинж, SIGN профайл, QUALIFIED, өөрийн digest, эхлүүлсэн иргэн.",
                "Chain, SIGN profile, QUALIFIED, your own digest, the same citizen.",
              ),
            },
            {
              title: "pades.Complete",
              text: say("TSA + OCSP/CRL → PAdES-BASELINE-LT.", "TSA + OCSP/CRL → PAdES-BASELINE-LT."),
            },
          ]}
        />
        <p className={`${prose} mt-4`}>
          {say(
            "Цэвэр digest-д эхний хоёр алхам алгасагдана: утсан дээр зөвхөн displayText харагдах тул тэр текст юуг зөвшөөрч байгааг үнэн бичнэ.",
            "A bare digest skips the first two steps: the phone shows only displayText, so that text must say truthfully what is being approved.",
          )}
        </p>
      </Section>

      <Section id="sdks" eyebrow="SDK" title={say("SDK болон эх код", "SDKs and source")}>
        <Facts
          rows={sdks.map(([label, url]) => [
            label,
            <a key={url} href={url} className="break-all text-accent hover:underline">
              {url}
            </a>,
          ])}
        />
      </Section>

      <PageFoot
        docs={[
          { slug: "systems-eid", label: eid.name },
          { slug: "signing", label: say("Баримт ба гарын үсэг", "Documents and signing") },
          { slug: "systems-developer", label: say("Хөгжүүлэгчийн портал", "Developer portal") },
          { slug: "identity", label: say("Танилт ба эрх", "Identity") },
        ]}
        next={{ href: "/dev/build", label: say("Апп бүтээх", "Build apps") }}
      />
    </PageBody>
  );
}
