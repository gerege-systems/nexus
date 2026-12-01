import { Suspense } from "react";
import { WorkConnectorCallback } from "@/features/work/connectors";

/** Where a connector's sign-in returns; it reads the address, so it waits for the client. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <WorkConnectorCallback />
    </Suspense>
  );
}
