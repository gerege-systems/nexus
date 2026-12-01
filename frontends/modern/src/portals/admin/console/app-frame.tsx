"use client";

/**
 * The client half of a console app on a host of its own (src/portals/admin/console/console-app.ts):
 * the console's frame with the app's menu, and the operator's session read
 * from the console's API on the console's host. Signing in is the console's
 * widget as a popup over the app's own front page (SignInPopup, opened by each
 * «Консолоор нэвтрэх»); signing out ends the session the console has.
 */

import React, { useMemo, useRef } from "react";

import Console, { type ConsoleApp, type ConsoleSession } from "@/portals/admin/console/console";
import { ConsoleSignIn } from "@/portals/admin/console/console-sign-in";
import { SignInPopup } from "@/portals/admin/console/operator-card";
import { OperatorSignIn } from "@/portals/admin/console/operator-sign-in";
import { cp, setConsoleAPI, Unauthorized } from "@/portals/admin/console/api";
import { useI18n } from "@/shared/i18n";

type Door = React.ComponentType<{ eid: React.ReactNode; form: React.ReactNode; eidOn?: boolean }>;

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
  // The app's front page, its sign-in button where the form would be, and the
  // console's widget as a popup over it. Stable: ConsoleSignIn re-renders as
  // somebody types, and a new component each time would close the popup.
  const Door = useMemo<Door>(
    () =>
      function AppDoor({ eid, form }) {
        return (
          <>
            <Landing eid={null} eidOn={eid != null} form={<OperatorSignIn eid={eid != null} />} />
            <SignInPopup eid={eid} form={form} />
          </>
        );
      },
    [Landing],
  );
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
      // e-ID's same-device return lands on the console's host, which sends the
      // operator back here (app/cp/return-to-app.tsx).
      SignIn: ({ onSignedIn }) => (
        <ConsoleSignIn onSignedIn={onSignedIn} Landing={Door} eidNext={`/cp?next=${encodeURIComponent(window.location.href)}`} />
      ),
      // The account lives in the console.
      account,
    }),
    [account, Door],
  );

  return (
    <Console apps={apps} home={home} session={session}>
      {children}
    </Console>
  );
}
