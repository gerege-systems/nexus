"use client";

import { use } from "react";
import { ReceivedItem } from "@/features/received/received";

/** One thing an AI assistant sent (features/received). */
export default function ReceivedItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ReceivedItem id={id} />;
}
