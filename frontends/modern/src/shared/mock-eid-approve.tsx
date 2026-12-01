"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";

import { coreApi } from "@/shared/api/client";

/**
 * The mock e-ID rail's «Dev нэвтрэх»: approves the session on screen, which on
 * the mock rail waits for it the way a real one waits for a phone. Nothing
 * unless the start said `mock` (the API does only off production). The screen's
 * own poll then finishes the sign-in. `approve` is another API's (the console's).
 */
export function MockEIDApprove({
  session,
  approve = coreApi.approveMockEID,
}: {
  session: { session_id: string; mock?: boolean } | null | undefined;
  approve?: (sessionID: string) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  if (!session?.mock) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      leadingIcon={<FlaskConical />}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void approve(session.session_id).finally(() => setBusy(false));
      }}
    >
      Dev нэвтрэх
    </Button>
  );
}
