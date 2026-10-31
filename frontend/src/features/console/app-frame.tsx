"use client";

/**
 * The client half of a console app on a host of its own (src/features/console/console-app.ts):
 * the console's frame with the app's menu, and the operator's session read
 * from the console's API on the console's host. Signing in is the console's
 * own (OperatorSignIn, a button inside the app's door); signing out ends the
 * session the console has.
 */

import React, { useMemo, useRef } from "react";

import Console, { type ConsoleApp, type ConsoleSession } from "@/features/console/console";
import { OperatorSignIn } from "@/features/console/operator-sign-in";
import { cp, setConsoleAPI, Unauthorized } from "@/features/console/api";
import { useI18n } from "@/shared/i18n";

type Door = React.ComponentType<{ eid: React.ReactNode; form: React.ReactNode }>;

export default function ConsoleAppFrame({
  api,
  account,
  apps,
  home,
  Landing,
  children,
}: {
  api: string;
  account: string;
  apps: ConsoleApp[];
  home: string;
  Landing: Door;
  children: React.ReactNode;
}) {
  // Before anything below asks the API: every call from this page goes there.
  setConsoleAPI(api);
  const { t } = useI18n();
  const text = useRef(t);
  text.current = t;
  // Stable, or the frame would read the session again on every render.
  const session = useMemo<ConsoleSession>(
    () => ({
      me: async () => {
        try {
          return (await cp.me()).operator;
        } catch (error) {
          if (error instanceof Unauthorized) return null;
          throw error;
        }
      },
      signOut: async () => {
        await cp.signOut();
      },
      subtitle: (who) => text.current(`cp.role.${who.role}`),
      // No form here: one button to the console's sign-in, which sends the operator back.
      SignIn: () => <Landing eid={null} form={<OperatorSignIn account={account} />} />,
      // The account lives in the console.
      account,
    }),
    [account, Landing],
  );

  return (
    <Console apps={apps} home={home} session={session}>
      {children}
    </Console>
  );
}
