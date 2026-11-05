"use client";

import { FolderOpen } from "lucide-react";
import { SignedLibrary } from "@/features/esign/signed-library";
import { useSay } from "@/shared/landing-kit";
import { ScreenTitle } from "@/shell/page-header";

/** «Баримтын сан»: every PDF signed through the platform (features/esign, /api/v1/esign/signed). */
export default function LibraryPage() {
  const say = useSay();
  return (
    <div className="flex w-full flex-col gap-5">
      <ScreenTitle
        icon={<FolderOpen />}
        title={say("Баримтын сан", "Documents")}
        subtitle={say("Платформоор гарын үсэг зурсан баримтууд.", "Documents signed through the platform.")}
      />
      <SignedLibrary />
    </div>
  );
}
