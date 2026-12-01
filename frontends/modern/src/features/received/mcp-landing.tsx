"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The MCP host's front page (MCP_HOST, mcp.nexus.gerege.net "/"): what an AI
// assistant can do with Nexus, and how to connect each one, step by step. In
// the console doors' vocabulary (app/landing.css lx-*, cp-*). Every claim is
// the code's: the one tool and its limits are backend person/received.go, the
// sign-in is ssoprovider/connector.go.

import { ArrowRight, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { request } from "@/shared/api/client";
import { spokenName } from "@/shared/brand";
import { BrandAccent } from "@/shared/brand-accent";
import { useBrand } from "@/shared/brand-context";
import { useResource } from "@/shared/hooks/use-resource";
import { Glyph, I, Tag, Tick, min, useSay, type Tone } from "@/shared/landing-kit";
import LanguageSwitcher from "@/shell/language-switcher";
import { possessive, useGuides } from "./mcp-guides";
import "./mcp-landing.css";

type Metadata = { connect_url?: string; authorization_servers?: string[] };

function CopyPill({ text, label, large = false }: { text: string; label: string; large?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`lx-pill lx-pill--primary${large ? " lx-pill--large" : ""}`}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />} {label}
    </button>
  );
}

export default function McpLanding() {
  const say = useSay();
  const brand = useBrand();
  // The page speaks the deployment's name, as the MCP server does (backend
  // received.go): the connector's name, and the word a person says in a chat.
  const { name } = brand;
  const short = spokenName(brand);
  const own = possessive(short);
  const meta = useResource(() => request<Metadata>("/mcp/metadata").catch(() => ({}) as Metadata), { initial: {} as Metadata });
  // The API's own address until the metadata names the MCP host's; read after
  // mounting, so the server's HTML and the browser's first render agree.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = meta.data.connect_url || (origin ? `${origin}/api/v1/mcp` : "");
  const nexus = meta.data.authorization_servers?.[0] || "";
  const inbox = `${nexus}/account/received`;

  const abilities: { tone: Tone; icon: string; title: string; text: string; chip: string }[] = [
    {
      tone: "blue",
      icon: I.out,
      chip: "send_to_nexus",
      title: say(`«${short} руу явуул»`, `«Send it to ${short}»`),
      text: say(
        `Чатад бичүүлсэн захидал, төлөвлөгөө, тайлан, кодоо нэг өгүүлбэрээр ${short}-дээ хадгална. Гарчиг ба markdown агуулга, 200 000 тэмдэгт хүртэл.`,
        `Keep a letter, a plan, a report or code from the chat in your ${short} with one sentence. A title and Markdown, up to 200,000 characters.`,
      ),
    },
    {
      tone: "violet",
      icon: I.key,
      chip: "OAuth 2.1 · PKCE",
      title: say("Нэг удаа нэвтэрнэ", "Sign in once"),
      text: say(
        `Туслах таныг ${short}-ийн өөрийн нэвтрэх хуудас руу илгээнэ — e-ID эсвэл нууц үгээр. Нууц үг тань туслахад очихгүй.`,
        `The assistant sends you to ${own} own sign-in page, with e-ID or a password. Your password never reaches the assistant.`,
      ),
    },
    {
      tone: "teal",
      icon: I.bell,
      chip: "/account/messages/received",
      title: say("Хонх дуугарна", "The bell rings"),
      text: say(
        "Ирсэн зүйл «AI-аас ирсэн» хэсэгт гарчиг, хэнээс, хэзээтэйгээ орж, хонхонд мэдэгдэл гарна. Хуулж, устгаж болно.",
        "What arrives lands in «From AI» with its title, sender and time, and rings your bell. Copy it or delete it.",
      ),
    },
    {
      tone: "amber",
      icon: I.shieldTick,
      chip: "nexus.send",
      title: say("Зөвхөн таных", "Yours alone"),
      text: say(
        "Туслах зөвхөн таны хувийн хэсэгт бичих эрх авна: байгууллагын өгөгдлийг уншихгүй, өөрчлөхгүй. Таныхыг өөр хэн ч харахгүй.",
        "The assistant may only write into your own space: it cannot read or change any organisation's data, and nobody else sees yours.",
      ),
    },
    {
      tone: "sky",
      icon: I.refresh,
      chip: "30 " + say("хоног", "days"),
      title: say("Холбоотой үлдэнэ", "Stays connected"),
      text: say(
        "Нэг цагийн token, 30 хоногийн эргэдэг refresh token — өдөр бүр дахин нэвтрэх шаардлагагүй.",
        "An hour's token and a rotating 30-day refresh token: no signing in again every day.",
      ),
    },
    {
      tone: "red",
      icon: I.eye,
      chip: "HTML → " + say("текст", "text"),
      title: say("Аюулгүй харагдана", "Shown safely"),
      text: say(
        "Туслах вэб хуудсаас иш татсан ч HTML нь ажиллахгүй, текст болно; холбоос зөвхөн https ба mailto.",
        "Even when the assistant quotes a web page its HTML never runs; it shows as text, and links are https and mailto only.",
      ),
    },
  ];

  const guides = useGuides(url);

  return (
    <BrandAccent className="lx cp-door mcp-door">
      <div id="top">
        <header className="lx-nav">
          <div className="lx-nav__bar">
            <a href="#top" className="lx-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} />
              <span>{brand.name}</span>
              <span className="lx-chip lx-chip--tiny t-violet cp-door__chip">MCP</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#abilities">{say("Чадвар", "What it does")}</a>
              <a href="#connect">{say("Холбох заавар", "How to connect")}</a>
              <a href="#use">{say("Ашиглах", "Using it")}</a>
              <a href="#protocol">{say("Протокол", "Protocol")}</a>
            </nav>
            <div className="lx-nav__actions">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              {nexus ? (
                <a className="lx-pill lx-pill--light" href={inbox}>
                  {say("AI-аас ирсэн", "From AI")}
                </a>
              ) : null}
            </div>
          </div>
        </header>

        <main>
          <section className="cp-hero" aria-labelledby="mcp-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-violet" aria-hidden="true">
                  <Glyph d={I.sparkle} size={16} width={2.4} />
                </span>
                Model Context Protocol · Claude · ChatGPT · Gemini
              </span>
              <h1 id="mcp-hero-title">
                {say("AI туслахаасаа —", "From your AI assistant")}
                <br />
                <em>{say(`шууд ${short} руу.`, `straight into ${short}.`)}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  `Claude, ChatGPT, Gemini-тэй ярилцаж байгаад «${short} руу явуул» гэхэд л болно — бичүүлсэн зүйл тань таны ${short}-д хадгалагдаж, хонх дуугарна. Хуулж буулгах, файл татах хэрэггүй.`,
                  `Talk to Claude, ChatGPT or Gemini and say «send it to ${short}»: what you made is kept in your ${short} and your bell rings. No copying and pasting, no downloads.`,
                )}
              </p>
              <div className="mcp-url">
                <span className="lx-mono">{url}</span>
                <CopyPill text={url} label={say("Хаяг хуулах", "Copy address")} />
              </div>
              <div className="cp-hero__cta">
                <a href="#connect" className="lx-pill lx-pill--light lx-pill--large">
                  {say("Холбох заавар", "How to connect")} <ArrowRight aria-hidden="true" />
                </a>
              </div>
              <ul className="lx-hero__ticks cp-hero__ticks">
                <li>
                  <Tick tone="amber" />
                  Claude
                </li>
                <li>
                  <Tick tone="teal" />
                  ChatGPT
                </li>
                <li>
                  <Tick tone="blue" />
                  Gemini CLI
                </li>
              </ul>
            </div>
            <ChatMock />
          </section>

          <section className="lx-s" id="abilities" aria-labelledby="mcp-abilities-title">
            <div className="lx-center">
              <Tag tone="violet">{say("ЧАДВАР", "WHAT IT DOES")}</Tag>
              <h2 className="lx-h2" id="mcp-abilities-title">
                {say("Нэг өгүүлбэр — ", "One sentence, ")}
                <em>{say(`таны ${short}-д`, `into your ${short}`)}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Туслах юу хийж чадах, юу хийж чадахгүйг яг кодоор нь бичив.",
                  "What the assistant can and cannot do, exactly as the code has it.",
                )}
              </p>
            </div>
            <div className="lx-grid lx-grid--even" style={min("280px")}>
              {abilities.map((a) => (
                <div key={a.title} className={`lx-box cp-feature t-${a.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-icon lx-icon--lift">
                      <Glyph d={a.icon} size={22} />
                    </span>
                    <span className="lx-chip lx-chip--flat lx-mono">{a.chip}</span>
                  </span>
                  <b className="lx-b17">{a.title}</b>
                  <span className="lx-body14">{a.text}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lx-s" id="connect" aria-labelledby="mcp-connect-title">
            <div className="lx-center">
              <Tag tone="blue">{say("ХОЛБОХ ЗААВАР", "HOW TO CONNECT")}</Tag>
              <h2 className="lx-h2" id="mcp-connect-title">
                {say("Таван минутад ", "Connected ")}
                <em>{say("холбогдоно", "in five minutes")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  `Танд ${short}-ийн бүртгэл (e-ID эсвэл нууц үг), туслахдаа нэвтэрсэн байх, доорх хаяг хэрэгтэй. Туслахаа сонгоод алхмыг дагана.`,
                  `You need a ${short} account (e-ID or a password), to be signed in to your assistant, and the address below. Pick your assistant and follow the steps.`,
                )}
              </p>
              <div className="mcp-url mcp-url--center">
                <span className="lx-mono">{url}</span>
                <CopyPill text={url} label={say("Хуулах", "Copy")} />
              </div>
            </div>
            <div className="mcp-guides">
              {guides.map((g) => (
                <article key={g.id} id={g.id} className={`lx-box mcp-guide t-${g.tone}`}>
                  <header>
                    <b className="lx-b17">{g.name}</b>
                    <span className="lx-body14">{g.who}</span>
                  </header>
                  <ol>
                    {g.steps.map((step, i) => (
                      <li key={i}>
                        <span className="mcp-step lx-mono">{i + 1}</span>
                        <span className="lx-body14">{step}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>

          <section className="lx-s" id="use" aria-labelledby="mcp-use-title">
            <div className="lx-center">
              <Tag tone="teal">{say("АШИГЛАХ", "USING IT")}</Tag>
              <h2 className="lx-h2" id="mcp-use-title">
                {say("Юу гэж хэлэх, ", "What to say, ")}
                <em>{say("хаанаас харах", "where to find it")}</em>
              </h2>
            </div>
            <div className="lx-grid lx-grid--even" style={min("300px")}>
              <div className="lx-box mcp-tips t-teal">
                <b className="lx-b17">{say("Ингэж хэлнэ", "Say it like this")}</b>
                <ul>
                  <li>{say(`«Энэ захидлыг ${short} руу явуул»`, `«Send this letter to ${short}»`)}</li>
                  <li>
                    {say(
                      `«Өнөөдрийн хурлын тэмдэглэлийг гарчигтай нь ${short}-д хадгал»`,
                      `«Save today's meeting notes to ${short} with a title»`,
                    )}
                  </li>
                  <li>{say(`«Дээрх хүснэгтийг ${short} руу илгээ»`, `«Send the table above to ${short}»`)}</li>
                </ul>
                <span className="lx-body14">
                  {say(
                    `«${short}» гэдэг үгийг дурдвал туслах хэрэгслээ сонгоно. Туслах эцсийн бичвэрийг өөрөө явуулдаг — товчлохгүйгээр бүтнээр нь гэвэл илүү тодорхой.`,
                    `Naming «${short}» is what makes the assistant pick the tool. It sends the finished text itself; ask for it in full if you do not want a summary.`,
                  )}
                </span>
              </div>
              <div className="lx-box mcp-tips t-blue">
                <b className="lx-b17">{say("Хаанаас харах", "Where it lands")}</b>
                <ul>
                  <li>{say("Хонх — «Claude-аас ирсэн» гэх мэт мэдэгдэл", "The bell: a «From Claude» notification")}</li>
                  <li>
                    {say(
                      "Үйл явдал → «AI-аас ирсэн» — бүх ирсэн зүйл, шинэ нь дээрээ",
                      "Activity → «From AI»: everything that arrived, newest first",
                    )}
                  </li>
                  <li>{say("Нээхэд уншсан болно; «Хуулах», «Устгах» товчтой", "Opening marks it read; «Copy» and «Delete» are there")}</li>
                </ul>
                {nexus ? (
                  <a className="lx-pill lx-pill--light" href={inbox}>
                    {say("AI-аас ирсэн рүү", "Open «From AI»")} <ArrowRight aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <div className="lx-box mcp-tips t-amber">
                <b className="lx-b17">{say("Хязгаар ба салгах", "Limits and disconnecting")}</b>
                <ul>
                  <li>
                    {say("Нэг удаад гарчиг 200, агуулга 200 000 тэмдэгт", "Per send: a 200-character title, 200,000 characters of content")}
                  </li>
                  <li>{say("Зөвхөн бичвэр (markdown) — зураг, файл биш", "Text (Markdown) only, not images or files")}</li>
                  <li>
                    {say(
                      `Салгах: туслахынхаа Connectors/Apps хэсгээс ${name}-ийг устгана`,
                      `To disconnect, remove ${name} from your assistant's Connectors or Apps`,
                    )}
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section className="lx-s lx-s--band" id="protocol" aria-labelledby="mcp-protocol-title">
            <div className="lx-band lx-band--row t-violet cp-trust">
              <div className="lx-col" style={{ flex: "1 1 400px" }}>
                <Tag tone="violet" card>
                  {say("ПРОТОКОЛ", "PROTOCOL")}
                </Tag>
                <h2 className="lx-h2" id="mcp-protocol-title">
                  {say("Нээлттэй стандарт, ", "Open standards, ")}
                  <em>{say("өөрийн нэвтрэлт", `${own} own sign-in`)}</em>
                </h2>
                <p className="lx-p">
                  {say(
                    "MCP Streamable HTTP (JSON-RPC, stateless). Туслах өөрийгөө бүртгүүлнэ (RFC 7591), хаана нэвтрэхийг metadata-аас уншина (RFC 9728, 8414), PKCE заавал. Код зөвхөн туслахын өөрийн callback руу буцна.",
                    "MCP Streamable HTTP (JSON-RPC, stateless). The assistant registers itself (RFC 7591), reads where to sign in from the metadata (RFC 9728, 8414), PKCE required. Codes return only to the assistant's own callback.",
                  )}
                </p>
                <span className="lx-wrap">
                  {["2025-11-25", "2025-06-18", "2025-03-26"].map((v) => (
                    <span key={v} className="lx-chip lx-mono">
                      MCP {v}
                    </span>
                  ))}
                </span>
              </div>
              <div className="cp-tx" style={{ flex: "1 1 480px" }}>
                <div className="cp-tx__head lx-mono">POST {url}</div>
                <div className="cp-tx__body">
                  <span className="t-blue">
                    <b className="lx-mono">method</b>tools/call
                  </span>
                  <span className="t-violet">
                    <b className="lx-mono">name</b>send_to_nexus
                  </span>
                  <span className="t-teal">
                    <b className="lx-mono">arguments</b>title, content (markdown)
                  </span>
                  <span className="cp-tx__commit lx-mono">Authorization: Bearer · scope nexus.send</span>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>© 2026 Gerege Systems LLC · {brand.name} MCP</span>
            <span className="lx-wrap lx-mono">{url}</span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

/** A chat that sends to Nexus, drawn. Decorative. */
function ChatMock() {
  const say = useSay();
  const short = spokenName(useBrand());
  return (
    <div className="cp-mock mcp-chat" aria-hidden="true">
      <div className="cp-mock__main" style={{ gridColumn: "1 / -1" }}>
        <span className="mcp-chat__me">
          {say(`Хархорин руу 3 өдрийн аяллын төлөвлөгөөг ${short} руу явуулаарай`, `Send the 3-day Kharkhorin trip plan to ${short}`)}
        </span>
        <span className="mcp-chat__tool t-violet">
          <Glyph d={I.out} size={16} />
          <span className="lx-mono">send_to_nexus</span>
          <span className="lx-chip lx-chip--flat lx-mono">title · content</span>
        </span>
        <span className="mcp-chat__ai">
          {say(
            `Илгээлээ. ${short}-ийн «AI-аас ирсэн» хэсэгт «Хархорин руу 3 өдрийн аялал» гэж харагдана.`,
            `Sent. It is in ${short} under «From AI» as «3 days to Kharkhorin».`,
          )}
        </span>
        <span className="mcp-chat__bell t-teal">
          <Glyph d={I.bell} size={16} />
          <b>{say("Claude-аас ирсэн", "From Claude")}</b>
          <span>{say("Хархорин руу 3 өдрийн аялал", "3 days to Kharkhorin")}</span>
        </span>
      </div>
    </div>
  );
}
