"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FlaskConical } from "lucide-react";
import { useState } from "react";

import { coreApi } from "@/shared/api/client";

/** The mock e-ID rail's canned citizen: what it answers a QR start with (backend identity/eid/mock.go). */
export const MOCK_NATIONAL_ID = "AA90010111";

// The mock rail answers a poll at once rather than holding it open, and waits
// for an approval, which this gives straight after the start. Polling back to
// back would still spend the poll budget (429), hence the gap.
const POLL_GAP_MS = 500;
const MAX_POLLS = 20;

/**
 * Development only: signs in as the mock rail's citizen in one click. The login
 * screen shows it when /auth/sso/config answers mock_login, which the API does
 * only on the mock e-ID rail outside production.
 */
export default function MockLogin({ onSignedIn, className }: { onSignedIn: () => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      // The QR start, not the by-number one: the latter is a push to a phone
      // and budgeted at three per ten minutes per number, which a developer
      // signing in and out runs into within the hour.
      const { session_id } = await coreApi.startEID();
      await coreApi.approveMockEID(session_id);
      for (let i = 0; i < MAX_POLLS; i++) {
        const { state } = await coreApi.pollEID(session_id);
        if (state === "COMPLETE") return onSignedIn();
        if (state === "EXPIRED" || state === "REFUSED") throw new Error(`mock sign-in ${state.toLowerCase()}`);
        await new Promise((resolve) => setTimeout(resolve, POLL_GAP_MS));
      }
      throw new Error("mock sign-in did not complete");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("grid gap-1.5", className)}>
      <Button variant="outline" size="lg" className="w-full" leadingIcon={<FlaskConical />} disabled={busy} onClick={() => void signIn()}>
        {/* A phone has half a row for it (app/(auth)/login). */}
        <span className="lg:hidden">Dev нэвтрэлт</span>
        <span className="max-lg:hidden">Dev: sign in as {MOCK_NATIONAL_ID}</span>
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
