import EIDCallback from "./eid-callback";

/**
 * Read at request time, like app/cp/layout.tsx: the console's hostname is this
 * deployment's, not the public build's, and it is only needed to send a
 * console's same-device return on (EIDCallback).
 */
export const dynamic = "force-dynamic";

export default function EIDCallbackPage() {
  return (
    <EIDCallback
      consoleHost={(process.env.CONTROL_PLANE_HOST || "").trim().toLowerCase()}
      appScheme={(process.env.APP_URL_SCHEME || "gerege-nexus").trim().toLowerCase()}
    />
  );
}
