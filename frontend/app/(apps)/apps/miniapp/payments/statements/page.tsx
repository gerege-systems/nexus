"use client";

import { PaymentsConsole } from "@/components/miniapp/payments/PaymentsConsole";

/** An app's statement: every movement of its money, on screen and as CSV (miniapp.finance). */
export default function MiniappStatementsPage() {
  return <PaymentsConsole section="statements" />;
}
