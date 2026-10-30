"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useParams } from "next/navigation";

import PayLink from "@/components/pay/PayLink";

/** /pay/<token> — one payment, as a merchant's link or QR names it. */
export default function PayTokenPage() {
  const { token } = useParams<{ token: string }>();
  return <PayLink link={{ token }} />;
}
