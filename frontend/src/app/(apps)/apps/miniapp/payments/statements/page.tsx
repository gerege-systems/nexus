"use client";

import { PaymentsConsole } from "@/features/miniapp/payments/payments-console";

/** An app's statement: every movement of its money, on screen and as CSV (miniapp.finance). */
export default function MiniappStatementsPage() {
  return <PaymentsConsole section="statements" />;
}
