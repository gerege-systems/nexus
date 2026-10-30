"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useAccess } from "@/shell/access";
import type { WalletAccount } from "@/features/bank/api";
import { SendSheet } from "./send-sheet";
import { ReceiveSheet } from "./receive-sheet";
import { RequestSheet } from "./request-sheet";
import { OpenAccountSheet } from "./open-account-sheet";

export type WalletSheet = "send" | "receive" | "request" | "open";

/**
 * The four sheets that move money or open an account, one open at a time
 * (a sheet a sheet opens stacks over it — see src/shared/motion). The
 * wallet screen and the person's home both open them from the balance card's
 * verbs; `onChanged` is told when money moved or an account opened, so the
 * figures behind the sheet can be read again.
 */
export function WalletSheets({
  sheet,
  onSheet,
  accounts,
  onChanged,
  onOpened,
}: {
  sheet: WalletSheet | null;
  onSheet: (sheet: WalletSheet | null) => void;
  accounts: WalletAccount[];
  onChanged: () => void;
  /** After an account opened; defaults to `onChanged`. */
  onOpened?: () => void;
}) {
  const { me } = useAccess();
  const toggle = (name: WalletSheet) => (open: boolean) => onSheet(open ? name : null);
  return (
    <>
      <SendSheet open={sheet === "send"} onOpenChange={toggle("send")} accounts={accounts} onSent={onChanged} />
      <ReceiveSheet open={sheet === "receive"} onOpenChange={toggle("receive")} accounts={accounts} onOpenAccount={() => onSheet("open")} />
      <RequestSheet open={sheet === "request"} onOpenChange={toggle("request")} accounts={accounts} />
      <OpenAccountSheet
        open={sheet === "open"}
        onOpenChange={toggle("open")}
        defaultHolder={me?.name || ""}
        onOpened={onOpened ?? onChanged}
      />
    </>
  );
}
