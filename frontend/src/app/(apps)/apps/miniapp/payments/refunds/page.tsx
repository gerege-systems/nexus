"use client";

import { PaymentsConsole } from "@/features/miniapp/payments/payments-console";

/** Every refund of the organisation's apps. A section of the payments console. */
export default function MiniappRefundsPage() {
  return <PaymentsConsole section="refunds" />;
}
