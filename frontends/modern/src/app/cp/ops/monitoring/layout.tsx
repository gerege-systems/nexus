import "@/portals/admin/monitor/monitor.css";

/** The console's charts (Ops › «Хяналт»): the same figures as /cp/ops, over a window. The chart colours' scope. */
export default function MonitoringLayout({ children }: { children: React.ReactNode }) {
  return <div className="monitor-root">{children}</div>;
}
