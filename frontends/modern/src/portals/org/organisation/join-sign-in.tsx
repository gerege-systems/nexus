"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The way in on an organisation's public join page (/join/<slug>) for somebody who is not signed in. On a private
// platform a first e-ID sign-in opens no account (backend auth.MayProvisionAccount), so the page does not offer one as
// the way to join: it says this organisation takes new people by invitation, and offers sign-in only to people who
// already have an account. The mode is the one the sign-in screen reads (/auth/sso/config); unread, the page offers
// sign-in as before, and the sign-in screen says the rest.

import Link from "next/link";
import { LogIn } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/shell/api";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

export function JoinSignIn({ slug }: { slug: string }) {
  const { t } = useI18n();
  const mode = useResource<string>(async () => (await api.ssoConfig()).access_mode || "public", { initial: "" });
  if (mode.loading) {
    return (
      <div className="flex justify-center py-4">
        <Spinner decorative />
      </div>
    );
  }
  const inviteOnly = mode.data === "private";
  return (
    <div className="space-y-4">
      {inviteOnly ? (
        <Alert variant="info">{t("join.message.invite_only")}</Alert>
      ) : (
        <p className="text-sm text-muted">{t("join.view.signin_hint")}</p>
      )}
      <Button asChild size="lg" leadingIcon={<LogIn />}>
        <Link href={`/login?next=${encodeURIComponent(`/join/${slug}`)}`}>
          {t(inviteOnly ? "join.action.signin_existing" : "join.action.signin")}
        </Link>
      </Button>
    </div>
  );
}
