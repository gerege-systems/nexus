"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Which ways in this deployment opens beside e-ID (GET /auth/sso/config): a username with its password
// (auth.username_login) and a passkey (auth.passkey_login, only with the first). The core ships both off — e-ID is the
// way in — and a distribution switches them on (AUTH_USERNAME_LOGIN, AUTH_PASSKEY_LOGIN or the console); every screen
// that offers a password, a passkey or a second step for the password asks this first. null while unknown.

import { useEffect, useState } from "react";
import { coreApi } from "@/shared/api/client";

export type SignInMethods = { password: boolean; passkey: boolean };

let pending: Promise<SignInMethods> | null = null;

export function useSignInMethods(): SignInMethods | null {
  const [methods, setMethods] = useState<SignInMethods | null>(null);
  useEffect(() => {
    let alive = true;
    (pending ??= coreApi.ssoConfig().then(
      (c) => {
        const password = c.username_login === true && c.local_login !== false;
        return { password, passkey: password && c.passkey_login === true };
      },
      () => {
        pending = null;
        return { password: false, passkey: false };
      },
    )).then((m) => alive && setMethods(m));
    return () => {
      alive = false;
    };
  }, []);
  return methods;
}
