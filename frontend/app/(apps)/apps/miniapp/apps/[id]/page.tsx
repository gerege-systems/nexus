"use client";

import { useParams } from "next/navigation";
import { AppEditor } from "@/components/miniapp/dev/AppEditor";

/** One mini app in the developer console, opened from the list. */
export default function MiniappEditorPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params?.id ?? "");
  return <AppEditor key={id} id={id} />;
}
