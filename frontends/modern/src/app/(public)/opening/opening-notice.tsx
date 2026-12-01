"use client";

import { Alert } from "@/components/ui/alert";

import { SignInFrame, SignInHeading } from "@/features/auth/sign-in-frame";
import { useI18n } from "@/shared/i18n";

export default function OpeningNotice({ consoleURL }: { consoleURL: string }) {
  const { t } = useI18n();
  // Shown as its host (admin.example.mn), linked to the console itself.
  const shown = consoleURL.replace(/^https?:\/\//, "").replace(/\/cp$/, "") || consoleURL;
  return (
    <SignInFrame linkHome={false}>
      <SignInHeading title={t("setup.opening.title")} lede={t("setup.opening.body")} />
      <Alert variant="info">
        {t("setup.opening.admin_hint")}
        {consoleURL ? (
          <>
            {" "}
            {/* Another host: a full navigation, not the router's. */}
            <a href={consoleURL} className="font-semibold underline">
              {shown}
            </a>
          </>
        ) : null}
      </Alert>
    </SignInFrame>
  );
}
