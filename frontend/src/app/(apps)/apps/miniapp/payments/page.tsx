"use client";

import { PaymentsConsole } from "@/components/miniapp/payments/PaymentsConsole";

/** Every payment of the organisation's apps, one opened over the list (`?pi=`). The module's `dev_payments` menu entry. */
export default function MiniappPaymentsPage() {
  return <PaymentsConsole section="payments" />;
}
