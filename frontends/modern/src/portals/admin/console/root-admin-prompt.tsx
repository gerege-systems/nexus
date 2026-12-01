"use client";

/**
 * The developer organisation's first admin, asked for the moment an operator who may name one
 * signs in to the console while it has none (migration 00195 builds the organisation in; there is
 * no «first organisation» to create). The e-ID QR code is read then and there, and whoever approves
 * it becomes the organisation's admin (backend console/tenants/root_admin.go). «Later» hides it
 * until the next sign-in; the organisation's page names an admin too.
 */

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import EIDLogin from "@/features/auth/eid-login";
import { keepTypedInput } from "@/shared/dialog";
import { useSay } from "@/shared/landing-kit";
import { cp, request } from "./api";
import { useConsole } from "./console";

const LATER = "gerege_cp_root_admin_later";

// Whether the developer organisation still needs its first admin, and naming them from the e-ID read
// on this console (backend console/tenants/root_admin.go).
const needed = () => request<{ needed: boolean }>("/root-admin");
const name = (sessionID: string, signal?: AbortSignal) =>
  request<{ state: string; name?: string }>("/root-admin", { method: "POST", body: JSON.stringify({ session_id: sessionID }), signal });

export function RootAdminPrompt() {
  const say = useSay();
  const { operator } = useConsole();
  const may = operator.role === "superadmin" || operator.role === "operator";
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!may) return;
    try {
      if (sessionStorage.getItem(LATER)) return;
    } catch {}
    needed().then(
      (r) => setOpen(r.needed),
      () => {},
    );
  }, [may]);

  const later = () => {
    try {
      sessionStorage.setItem(LATER, "1");
    } catch {}
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && later()}>
      <DialogContent {...keepTypedInput({ dismissible: false })} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{say("Хөгжүүлэгч байгууллагын анхны админ", "The developer organisation's first admin")}</DialogTitle>
          <DialogDescription>
            {say(
              "Хөгжүүлэгч байгууллага суурьт бий, админгүй байна. Анхны админ болох хүн e-ID-ээрээ QR кодыг уншуулна — тэр хүн сайт нээгдмэгц e-ID-ээр админаар нэвтэрнэ.",
              "The developer organisation is built in and has no admin. Its first admin reads this QR code with their e-ID — they sign in as admin with e-ID once the site opens.",
            )}
          </DialogDescription>
        </DialogHeader>
        {done ? (
          <Alert variant="success">{say("Анхны админ бүртгэгдлээ.", "The first admin is named.")}</Alert>
        ) : (
          <EIDLogin
            variant="signin"
            compact
            flow={{
              kind: "cp-link",
              start: (phone) => cp.eidStart(phone),
              qr: (sessionID, signal) => cp.eidQR(sessionID, signal),
              finish: (sessionID, signal) => name(sessionID, signal),
              approve: (sessionID) => cp.eidApproveMock(sessionID),
            }}
            onLinked={() => setDone(true)}
          />
        )}
        <div className="flex justify-end">
          {done ? (
            // Read again from the top: getting started and the site's banner both changed.
            <Button onClick={() => window.location.reload()}>{say("Хаах", "Close")}</Button>
          ) : (
            <Button variant="outline" onClick={later}>
              {say("Дараа", "Later")}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
