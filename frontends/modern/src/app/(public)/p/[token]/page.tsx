"use client";

import { useParams } from "next/navigation";
import { SharedWorkPage } from "@/features/work/pages";

/** A «Work» page its owner shared by link (backend person/work_tools.go). */
export default function Page() {
  const { token } = useParams<{ token: string }>();
  return <SharedWorkPage token={token} />;
}
