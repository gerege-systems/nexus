import { redirect } from "next/navigation";

/** One thing an AI assistant sent opens in «Мессеж» › «AI-аас ирсэн», picked (features/received). */
export default async function ReceivedItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/account/messages/received?i=${encodeURIComponent(id)}`);
}
