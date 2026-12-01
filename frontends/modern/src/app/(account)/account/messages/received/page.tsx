"use client";

import { Suspense } from "react";

import { ReceivedList } from "@/features/received/received";

/** «Мессеж» › «AI-аас ирсэн»: what the person's AI assistants sent them (features/received; ?i= opens one). A home's tab only. */
export default function ReceivedPage() {
  return (
    <Suspense>
      <ReceivedList />
    </Suspense>
  );
}
