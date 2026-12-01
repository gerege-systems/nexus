import DeckViewer from "@/features/slides/deck-viewer";
import { DECKS, deckBySlug } from "@/features/slides/decks";

export const dynamicParams = false;

export function generateStaticParams() {
  return DECKS.map((deck) => ({ deck: deck.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ deck: string }> }) {
  return { title: deckBySlug((await params).deck)?.title };
}

export default async function DeckPage({ params }: { params: Promise<{ deck: string }> }) {
  return <DeckViewer deck={deckBySlug((await params).deck)!} />;
}
