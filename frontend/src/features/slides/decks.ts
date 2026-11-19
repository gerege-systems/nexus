import type { Deck } from "./types";
import nexus from "./decks/nexus";
import workspace from "./decks/workspace";
import consoleDeck from "./decks/console";
import operatorApps from "./decks/operator-apps";
import developer from "./decks/developer";
import embedMcp from "./decks/embed-mcp";
import native from "./decks/native";

/** Every deck, in the gallery's order: the overview first, then a deck per host (or family of hosts). */
export const DECKS: Deck[] = [nexus, workspace, consoleDeck, operatorApps, developer, embedMcp, native];

export const deckBySlug = (slug: string) => DECKS.find((deck) => deck.slug === slug);
