/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Step by step, how each assistant connects to the MCP endpoint (mcp-landing.tsx).

import type { ReactNode } from "react";

import { spokenName } from "@/shared/brand";
import { useBrand } from "@/shared/brand-context";
import { useSay, type Tone } from "@/shared/landing-kit";

function Code({ children }: { children: ReactNode }) {
  return <code className="mcp-code lx-mono">{children}</code>;
}

/** The English possessive: Nexus' page, Vending.mn's page. */
export const possessive = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

export function useGuides(url: string) {
  const say = useSay();
  // The connector is added under the deployment's name, and a person says its
  // spoken one: both are what the MCP server calls itself (backend received.go).
  const brand = useBrand();
  const { name } = brand;
  const short = spokenName(brand);
  const own = possessive(short);
  // What a terminal calls the server: the spoken name as one command-line word.
  const alias =
    short
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "nexus";
  const guides: { id: string; tone: Tone; name: string; who: string; steps: ReactNode[] }[] = [
    {
      id: "claude",
      tone: "amber",
      name: "Claude",
      who: say("claude.ai, Claude Desktop (Windows, macOS)", "claude.ai and Claude Desktop (Windows, macOS)"),
      steps: [
        say(
          "claude.ai-д нэвтэрч зүүн доод буланд нэр дээрээ дараад Settings → Connectors руу орно.",
          "On claude.ai, open Settings → Connectors from your name at the bottom left.",
        ),
        say("«Add custom connector» дарна.", "Choose «Add custom connector»."),
        <>
          {say("Name: ", "Name: ")}
          <Code>{name}</Code>, Remote MCP server URL: <Code>{url}</Code>
          {say(" гэж бөглөөд Add дарна.", ", then Add.")}
        </>,
        say(
          `Жагсаалтад гарсан ${name}-ийн «Connect» дарна — ${short}-ийн нэвтрэх хуудас нээгдэнэ. e-ID эсвэл нууц үгээр нэвтэрч «Зөвшөөрөх» дарна.`,
          `Press «Connect» on ${name} in the list: ${own} sign-in page opens. Sign in with e-ID or your password and press «Allow».`,
        ),
        say(
          `Шинэ чатад «+» (Search and tools) цэснээс ${name} асаалттай эсэхийг шалгана.`,
          `In a new chat, check ${name} is switched on in the «+» (Search and tools) menu.`,
        ),
        say(
          `«Энэ төлөвлөгөөг ${short} руу явуул» гэж бичнэ. Анх удаа Claude send_to_nexus-ийг ажиллуулах зөвшөөрөл асууна — «Allow always» эсвэл «Allow once».`,
          `Write «send this plan to ${short}». The first time, Claude asks to run send_to_nexus: «Allow always» or «Allow once».`,
        ),
      ],
    },
    {
      id: "chatgpt",
      tone: "teal",
      name: "ChatGPT",
      who: say("Plus, Pro, Business — Developer mode-той", "Plus, Pro and Business, with Developer mode"),
      steps: [
        say(
          "chatgpt.com-ийг хөтөч дээр нээж Settings-д орно. Цэс нь хувилбараас хамаарч «Apps», «Connectors» эсвэл «Integrations → Plugins» гэж байдаг — Settings-ийн хайлтад «developer» гэж бичээд Developer mode-ийг асаана.",
          "Open chatgpt.com in a browser and go to Settings. Depending on the version the menu is «Apps», «Connectors» or «Integrations → Plugins»: type «developer» in Settings' search and turn on Developer mode.",
        ),
        say(
          "Тэр хэсэгт гарсан «Create» (эсвэл «Create app», «Add») товчийг дарна.",
          "Press the «Create» (or «Create app», «Add») button that appears there.",
        ),
        <>
          Name: <Code>{name}</Code>, MCP Server URL: <Code>{url}</Code>, Authentication: <Code>OAuth</Code>
          {say(". «I understand and want to continue»-г чагтлаад Create.", ". Tick «I understand and want to continue», then Create.")}
        </>,
        say(`${short}-ийн нэвтрэх хуудас нээгдэнэ — нэвтэрч «Зөвшөөрөх» дарна.`, `${own} sign-in page opens: sign in and press «Allow».`),
        say(`Шинэ чатад «+» → Developer mode → ${name}-ийг сонгоно.`, `In a new chat choose «+» → Developer mode → ${name}.`),
        say(
          `«Үүнийг ${short} руу явуул» гэж бичнэ. ChatGPT бичих үйлдэл болохоор баталгаажуулалт асууна — «Confirm».`,
          `Write «send this to ${short}». ChatGPT asks you to confirm a write action: «Confirm».`,
        ),
      ],
    },
    {
      id: "gemini",
      tone: "blue",
      name: "Gemini CLI",
      who: say(
        "Терминал дахь Gemini (вэб апп өөрийн connector дэмждэггүй)",
        "Gemini in the terminal (the web app takes no custom connectors)",
      ),
      steps: [
        <>
          {say("Терминалд: ", "In a terminal: ")}
          <Code>
            gemini mcp add --transport http {alias} {url}
          </Code>
        </>,
        <>
          {say("Gemini-г нээгээд ", "Start Gemini and run ")}
          <Code>/mcp auth {alias}</Code>
          {say(
            ` — хөтөч дээр ${short}-ийн нэвтрэх хуудас нээгдэнэ, нэвтэрч «Зөвшөөрөх» дарна.`,
            `: ${own} sign-in page opens in your browser; sign in and press «Allow».`,
          )}
        </>,
        <>
          <Code>/mcp</Code>
          {say(` — ${alias} «Ready», send_to_nexus хэрэгсэлтэй харагдана.`, ` shows ${alias} «Ready», with the send_to_nexus tool.`)}
        </>,
        say(
          `«Энэ дүгнэлтийг ${short} руу явуул» гэж бичээд хэрэгслийг ажиллуулахыг зөвшөөрнө.`,
          `Write «send this summary to ${short}» and allow the tool to run.`,
        ),
      ],
    },
    {
      id: "claude-code",
      tone: "violet",
      name: "Claude Code",
      who: say("Хөгжүүлэгчийн терминал", "The developer's terminal"),
      steps: [
        <>
          <Code>
            claude mcp add --transport http {alias} {url}
          </Code>
        </>,
        <>
          {say("Claude Code дотор ", "Inside Claude Code run ")}
          <Code>/mcp</Code>
          {say(
            ` → ${alias} → Authenticate. Хөтөч дээр нэвтэрч «Зөвшөөрөх» дарна.`,
            ` → ${alias} → Authenticate, then sign in and press «Allow» in the browser.`,
          )}
        </>,
        say(`«PR-ийн тайлбарыг ${short} руу явуул» гэх мэтээр ашиглана.`, `Use it as «send the PR description to ${short}», and so on.`),
      ],
    },
  ];
  return guides;
}
