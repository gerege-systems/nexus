"use client";

import { BoardSignService } from "@/portals/me/board/services";

/** «Үйлчилгээ» › «Гарын үсэг»: any PDF signed with the person's e-ID, PIN2 — the services' screen, in their menu (e-ID's sign-in returns here). */
export default function SignPage() {
  return <BoardSignService />;
}
