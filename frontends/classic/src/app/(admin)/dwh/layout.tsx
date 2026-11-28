import DwhConsole from "@/portals/admin/dwh/dwh-console";
import ControlPlaneDictionary from "@/shared/i18n/apps/ControlPlaneDictionary";
import { consoleAppAddresses } from "@/portals/admin/console/console-app";
// The chart palette is the monitoring app's (monitor-root below).
import "@/portals/admin/monitor/monitor.css";

/**
 * The data warehouse — BI and AI (reports.*). Gated by REPORTS_HOST exactly as /cp is by
 * CONTROL_PLANE_HOST: on any other host, and when unset in production, it does
 * not exist.
 *
 * It has no session of its own. The operator signs in to the console's API on
 * the console's host — the cookie there is host-only, and that API answers
 * nowhere else — so the address is worked out here, on the server, from
 * CONTROL_PLANE_HOST and handed to the browser. The console's host must list
 * this one in ALLOWED_ORIGINS for the credentialed calls to be answered.
 */
export default async function DwhLayout({ children }: { children: React.ReactNode }) {
  const { api, account } = await consoleAppAddresses(process.env.REPORTS_HOST, "/dwh");

  return (
    <div className="cp-root monitor-root dwh-root min-h-dvh">
      <ControlPlaneDictionary>
        <DwhConsole api={api} account={account}>
          {children}
        </DwhConsole>
      </ControlPlaneDictionary>
    </div>
  );
}
