"use client";

import { PaymentsConsole } from "@/features/miniapp/payments/payments-console";

/** Every payment of the organisation's apps, one opened over the list (`?pi=`). The module's `dev_payments` menu entry. */
export default function MiniappPaymentsPage() {
  return <PaymentsConsole section="payments" />;
}
