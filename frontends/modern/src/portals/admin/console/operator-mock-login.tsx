"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";

import { cp, type Operator } from "@/portals/admin/console/api";

// The mock rail waits for an approval, which this gives at once; the poll then
// finishes (the users' twin is features/auth/mock-login.tsx).
const POLL_GAP_MS = 500;
const MAX_POLLS = 20;

/**
 * Development only: the console's e-ID sign-in in one click, on the mock rail
 * (`/session/eid` answers `mock`, never in production). It signs in as the
 * operator whose e-ID is the mock citizen's — one that never linked e-ID is
 * refused, as on the real rail.
 */
export function OperatorMockLogin({ onSignedIn }: { onSignedIn: (operator: Operator) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const { session_id, flow_token } = await cp.eidStart();
      await cp.eidApproveMock(session_id);
      for (let i = 0; i < MAX_POLLS; i++) {
        const result = await cp.eidSignIn(session_id, undefined, undefined, flow_token);
        if (result.operator) return onSignedIn(result.operator);
        if (result.state !== "RUNNING") throw new Error(`dev sign-in: ${result.state.toLowerCase()}`);
        await new Promise((resolve) => setTimeout(resolve, POLL_GAP_MS));
      }
      throw new Error("dev sign-in did not complete");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        leadingIcon={<FlaskConical />}
        loading={busy}
        onClick={() => void signIn()}
      >
        Dev: e-ID mock
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
