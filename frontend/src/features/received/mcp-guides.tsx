/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Step by step, how each assistant connects to the MCP endpoint (mcp-landing.tsx).

import type { ReactNode } from "react";

import { useSay, type Tone } from "@/shared/landing-kit";

function Code({ children }: { children: ReactNode }) {
  return <code className="mcp-code lx-mono">{children}</code>;
}

export function useGuides(url: string) {
  const say = useSay();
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
          <Code>Gerege Nexus</Code>, Remote MCP server URL: <Code>{url}</Code>
          {say(" гэж бөглөөд Add дарна.", ", then Add.")}
        </>,
        say(
          "Жагсаалтад гарсан Gerege Nexus-ийн «Connect» дарна — Nexus-ийн нэвтрэх хуудас нээгдэнэ. e-ID эсвэл нууц үгээр нэвтэрч «Зөвшөөрөх» дарна.",
          "Press «Connect» on Gerege Nexus in the list: Nexus' sign-in page opens. Sign in with e-ID or your password and press «Allow».",
        ),
        say(
          "Шинэ чатад «+» (Search and tools) цэснээс Gerege Nexus асаалттай эсэхийг шалгана.",
          "In a new chat, check Gerege Nexus is switched on in the «+» (Search and tools) menu.",
        ),
        say(
          "«Энэ төлөвлөгөөг Nexus руу явуул» гэж бичнэ. Анх удаа Claude send_to_nexus-ийг ажиллуулах зөвшөөрөл асууна — «Allow always» эсвэл «Allow once».",
          "Write «send this plan to Nexus». The first time, Claude asks to run send_to_nexus: «Allow always» or «Allow once».",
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
          Name: <Code>Gerege Nexus</Code>, MCP Server URL: <Code>{url}</Code>, Authentication: <Code>OAuth</Code>
          {say(". «I understand and want to continue»-г чагтлаад Create.", ". Tick «I understand and want to continue», then Create.")}
        </>,
        say("Nexus-ийн нэвтрэх хуудас нээгдэнэ — нэвтэрч «Зөвшөөрөх» дарна.", "Nexus' sign-in page opens: sign in and press «Allow»."),
        say("Шинэ чатад «+» → Developer mode → Gerege Nexus-ийг сонгоно.", "In a new chat choose «+» → Developer mode → Gerege Nexus."),
        say(
          "«Үүнийг Nexus руу явуул» гэж бичнэ. ChatGPT бичих үйлдэл болохоор баталгаажуулалт асууна — «Confirm».",
          "Write «send this to Nexus». ChatGPT asks you to confirm a write action: «Confirm».",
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
          <Code>gemini mcp add --transport http nexus {url}</Code>
        </>,
        <>
          {say("Gemini-г нээгээд ", "Start Gemini and run ")}
          <Code>/mcp auth nexus</Code>
          {say(
            " — хөтөч дээр Nexus-ийн нэвтрэх хуудас нээгдэнэ, нэвтэрч «Зөвшөөрөх» дарна.",
            ": Nexus' sign-in page opens in your browser; sign in and press «Allow».",
          )}
        </>,
        <>
          <Code>/mcp</Code>
          {say(" — nexus «Ready», send_to_nexus хэрэгсэлтэй харагдана.", " shows nexus «Ready», with the send_to_nexus tool.")}
        </>,
        say(
          "«Энэ дүгнэлтийг Nexus руу явуул» гэж бичээд хэрэгслийг ажиллуулахыг зөвшөөрнө.",
          "Write «send this summary to Nexus» and allow the tool to run.",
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
          <Code>claude mcp add --transport http nexus {url}</Code>
        </>,
        <>
          {say("Claude Code дотор ", "Inside Claude Code run ")}
          <Code>/mcp</Code>
          {say(
            " → nexus → Authenticate. Хөтөч дээр нэвтэрч «Зөвшөөрөх» дарна.",
            " → nexus → Authenticate, then sign in and press «Allow» in the browser.",
          )}
        </>,
        say("«PR-ийн тайлбарыг Nexus руу явуул» гэх мэтээр ашиглана.", "Use it as «send the PR description to Nexus», and so on."),
      ],
    },
  ];
  return guides;
}
