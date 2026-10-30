"use client";

import { PaymentsConsole } from "@/components/miniapp/payments/PaymentsConsole";

/** One app's payments by presentment, terminal and sub-merchant. */
export default function MiniappPaymentsBreakdownPage() {
  return <PaymentsConsole section="breakdown" />;
}
