import BackupsConsole from "@/portals/admin/backups/backups-console";
import ControlPlaneDictionary from "@/shared/i18n/apps/ControlPlaneDictionary";
import { consoleAppAddresses } from "@/portals/admin/console/console-app";
// The chart palette is the monitoring app's (monitor-root below).
import "@/portals/admin/monitor/monitor.css";

/**
 * The backups app (backups.*): what was kept, when, whether it can be restored.
 * Gated by BACKUPS_HOST and signed in with the console's operator session, as
 * the monitoring app and the data warehouse are (src/portals/admin/console/console-app.ts).
 */
export default async function BackupsLayout({ children }: { children: React.ReactNode }) {
  const { api, account } = await consoleAppAddresses(process.env.BACKUPS_HOST, "/backups");
  return (
    <div className="cp-root monitor-root min-h-dvh">
      <ControlPlaneDictionary>
        <BackupsConsole api={api} account={account}>
          {children}
        </BackupsConsole>
      </ControlPlaneDictionary>
    </div>
  );
}
