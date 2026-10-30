"use client";

import { PaymentsConsole } from "@/features/miniapp/payments/payments-console";

/** One app's payments by presentment, terminal and sub-merchant. */
export default function MiniappPaymentsBreakdownPage() {
  return <PaymentsConsole section="breakdown" />;
}
