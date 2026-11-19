import DeckViewer from "@/features/slides/deck-viewer";
import { DECKS_EN, deckBySlug } from "@/features/slides/decks";

export const dynamicParams = false;

export function generateStaticParams() {
  return DECKS_EN.map((deck) => ({ deck: deck.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ deck: string }> }) {
  return { title: deckBySlug((await params).deck, true)?.title };
}

export default async function DeckPageEnglish({ params }: { params: Promise<{ deck: string }> }) {
  return <DeckViewer deck={deckBySlug((await params).deck, true)!} english />;
}
