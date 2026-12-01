"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 6 of the Home design artboard (landing/Home.dc.html).
export default function Part6() {
  const t = useT();
  return (
    <div className="[display:flex] [justify-content:center]">
      <Link className="[font-size:14px] [font-weight:700]" href="/architecture">
        {t("HLA архитектурыг 3D-ээр харах →")}
      </Link>
    </div>
  );
}
