"use client";

import { Suspense } from "react";
import { BoardServices } from "@/portals/me/board/services";

/** «Үйлчилгээ» at home: the person's own services and their organisations' (portals/me/board/services). */
export default function ServicesPage() {
  return (
    <Suspense>
      <BoardServices />
    </Suspense>
  );
}
