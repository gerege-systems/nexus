"use client";

import { PenLine } from "lucide-react";
import EidSignView from "@/features/esign/eid-sign-view";
import { useSay } from "@/shared/landing-kit";
import { ScreenTitle } from "@/shell/page-header";

/** «Үйлчилгээ» › «Гарын үсэг»: any PDF signed with the person's e-ID, PIN2 (features/esign, /api/v1/esign). */
export default function SignPage() {
  const say = useSay();
  return (
    <div className="flex w-full flex-col gap-5">
      <ScreenTitle
        icon={<PenLine />}
        title={say("Гарын үсэг", "Signature")}
        subtitle={say("PDF баримтдаа e-ID-ээрээ (PIN2) гарын үсэг зурна.", "Sign a PDF with your e-ID (PIN2).")}
      />
      <EidSignView />
    </div>
  );
}
