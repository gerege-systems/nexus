import type { Deck } from "./types";
import nexus from "./decks/nexus";
import workspace from "./decks/workspace";
import consoleDeck from "./decks/console";
import operatorApps from "./decks/operator-apps";
import developer from "./decks/developer";
import embedMcp from "./decks/embed-mcp";
import native from "./decks/native";
import nexusEn from "./decks/en/nexus";
import workspaceEn from "./decks/en/workspace";
import consoleEn from "./decks/en/console";
import operatorAppsEn from "./decks/en/operator-apps";
import developerEn from "./decks/en/developer";
import embedMcpEn from "./decks/en/embed-mcp";
import nativeEn from "./decks/en/native";

/** Every deck, in the gallery's order: the overview first, then a deck per host (or family of hosts). */
export const DECKS: Deck[] = [nexus, workspace, consoleDeck, operatorApps, developer, embedMcp, native];
/** The same decks in English, slide for slide (/docs/presentations/en, /docs/presentations/<deck>/en). */
export const DECKS_EN: Deck[] = [nexusEn, workspaceEn, consoleEn, operatorAppsEn, developerEn, embedMcpEn, nativeEn];

export const decksIn = (english: boolean) => (english ? DECKS_EN : DECKS);
export const deckBySlug = (slug: string, english = false) => decksIn(english).find((deck) => deck.slug === slug);

/** Where a deck (or the gallery, without a slug) is in a language. */
export const slidesHref = (english: boolean, slug?: string) => `/docs/presentations${slug ? `/${slug}` : ""}${english ? "/en" : ""}`;

/** The chrome's words in the two languages. */
export const UI = {
  mn: {
    gallery: "Танилцуулгууд",
    docs: "Баримт бичиг",
    lede: "Gerege Nexus-ийн ерөнхий танилцуулга, бүрэлдэхүүн хост бүрийн слайд. Сум, Space товчоор гүйлгэнэ, F — бүтэн дэлгэц, «PDF» — хэвлэж хадгална, «PPTX» — PowerPoint файл.",
    slides: "слайд",
    open: "Танилцуулга нээх",
    takeaway: "Дүгнэлт",
    building: "Бэлдэж байна…",
    full: "Бүтэн дэлгэц",
    exit: "Гарах",
    exitFull: "Бүтэн дэлгэцээс гарах",
    prev: "Өмнөх слайд",
    next: "Дараах слайд",
  },
  en: {
    gallery: "Presentations",
    docs: "Documentation",
    lede: "An overview of Gerege Nexus and a deck for each of its hosts. Arrows or Space to move, F for full screen, «PDF» to print, «PPTX» for a PowerPoint file.",
    slides: "slides",
    open: "Open the deck",
    takeaway: "Takeaway",
    building: "Building…",
    full: "Full screen",
    exit: "Exit",
    exitFull: "Exit full screen",
    prev: "Previous slide",
    next: "Next slide",
  },
};
