import LineScreen from "@/features/line/line-screen";

/**
 * Шугамын дэлгэц — шугам бүр өөрийн дэлгэцүүдтэй (`src/features/line/`).
 *
 * Хаяг нь `/`: `proxy.ts` шугамын `/`-ыг энд rewrite хийнэ (хөтөч — дэд
 * домэйноор, бүрхүүл — UA-гаар). Шугамыг серверийн `params`-аас дамжуулна —
 * rewrite үед client-ийн `useParams()` хоосон ирдэг.
 *
 * Хөтөч дээр дэлгэц нь бүтэн апп: өөрийн навигаци, нэвтрэлттэй. Native бүрхүүл
 * дотор навигаци, нэвтрэлт бүрхүүлийнх (SHELL_CONTRACT §1). Өгөгдөл бүхэлдээ
 * платформын API-аас; суулгаагүй модулийн хэсэг дээжээр бөглөгдөхгүй.
 */
export default async function LinePage({ params }: { params: Promise<{ line: string }> }) {
  const { line } = await params;
  return <LineScreen line={line} />;
}
