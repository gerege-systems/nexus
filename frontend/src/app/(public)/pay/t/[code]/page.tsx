"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useParams } from "next/navigation";

import PayLink from "@/components/pay/PayLink";

/** /pay/t/<code> — a terminal (a sticker, a machine) and whatever waits at it. */
export default function PayTerminalPage() {
  const { code } = useParams<{ code: string }>();
  return <PayLink link={{ code }} />;
}
