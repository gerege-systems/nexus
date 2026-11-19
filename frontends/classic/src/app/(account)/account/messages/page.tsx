"use client";

import { Suspense } from "react";

import { Messenger } from "@/features/messages/messenger";

/** «Мессеж»: conversations with organisations and colleagues (features/messages; ?c= is read in the browser). */
export default function MessagesPage() {
  return (
    <Suspense>
      <Messenger />
    </Suspense>
  );
}
