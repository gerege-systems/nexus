"use client";

import { PaymentsConsole } from "@/components/miniapp/payments/PaymentsConsole";

/** Every refund of the organisation's apps. A section of the payments console. */
export default function MiniappRefundsPage() {
  return <PaymentsConsole section="refunds" />;
}
