"use client";

import { Suspense } from "react";

import { BoardServices } from "@/features/board/services";

/** «2 самбар» › «Үйлчилгээ» (?g= picks a group, read in the browser). */
export default function BoardServicesPage() {
  return (
    <Suspense>
      <BoardServices />
    </Suspense>
  );
}
