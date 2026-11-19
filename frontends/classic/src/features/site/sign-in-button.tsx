"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import UserSignIn from "@/features/auth/user-sign-in";
import { api } from "@/shell/api";
import { EidButtonFace } from "@/shared/eid-button";

import { useT } from "./t";

// The header's e-ID Mongolia button (src/shared/eid-button.tsx). On a
// deployment that signs people in itself it opens the sign-in widget (e-ID
// Mongolia's QR at once) right here; a federated one — or a click before the
// config is read — follows the link to /login.
export default function SignInButton() {
  const t = useT();
  const [local, setLocal] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api
      .ssoConfig()
      .then(
        // Local unless this deployment signs people in somewhere else (an SSO client); an unreadable config counts as local.
        (sso) => !(sso.enabled && sso.local_login === false),
        () => true,
      )
      .then(setLocal);
  }, []);
  return (
    <>
      <Link
        href="/login"
        className="eid-btn eid-btn--compact"
        onClick={(e) => {
          if (!local) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        <EidButtonFace label={t("Нэвтрэх")} />
      </Link>
      {local ? <UserSignIn open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}
