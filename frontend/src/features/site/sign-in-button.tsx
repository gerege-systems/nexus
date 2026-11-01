"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import UserSignIn from "@/features/auth/user-sign-in";
import { api } from "@/shell/api";
import { useBrand } from "@/shared/brand-context";

// The header's eID Mongolia pill, the one the developer site draws. On a
// deployment that signs people in itself it opens the sign-in widget (eID
// Mongolia's QR at once) right here; a federated one — or a click before the
// config is read — follows the link to /login.
export default function SignInButton() {
  const brand = useBrand();
  const [local, setLocal] = useState<null | { usernameLogin: boolean }>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api
      .ssoConfig()
      .then(
        // The home page's rule (src/features/auth/sign-in.ts); an unreadable config counts as local.
        (sso) => (sso.enabled && sso.local_login === false ? null : { usernameLogin: sso.username_login !== false }),
        () => ({ usernameLogin: true }),
      )
      .then(setLocal);
  }, []);
  return (
    <>
      <Link
        href="/login"
        aria-label={brand.eid.name}
        className="lx-pill lx-pill--accent lx-pill--icon"
        onClick={(e) => {
          if (!local) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        <span aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/eid-mongolia.png" alt="" width={26} height={26} />
        </span>
        <b className="si-label [font-weight:inherit]">{brand.eid.name}</b>
      </Link>
      {local ? <UserSignIn open={open} onOpenChange={setOpen} usernameLogin={local.usernameLogin} /> : null}
    </>
  );
}
