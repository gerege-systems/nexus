"use client";

import { useParams } from "next/navigation";
import { AppEditor } from "@/features/miniapp/dev/app-editor";

/** One mini app in the developer console, opened from the list. */
export default function MiniappEditorPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params?.id ?? "");
  return <AppEditor key={id} id={id} />;
}
