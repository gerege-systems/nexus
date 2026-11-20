"use client";

/**
 * One metric's ninety days, drawn. Loaded with `next/dynamic` by the usage
 * screen so Recharts is fetched only when a chart is drawn. Not a route: only
 * page.tsx is routable.
 */

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { UsageSeries } from "@/portals/admin/console/api";

export default function UsageChart({ points, asLine }: { points: UsageSeries["points"]; asLine: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      {asLine ? (
        <LineChart data={points}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--gerege-border)" />
          <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--gerege-muted)" }} minTickGap={24} />
          <YAxis tick={{ fontSize: 10, fill: "var(--gerege-muted)" }} width={40} />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke="var(--gerege-blue)" dot={false} strokeWidth={2} />
        </LineChart>
      ) : (
        <BarChart data={points}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--gerege-border)" />
          <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--gerege-muted)" }} minTickGap={24} />
          <YAxis tick={{ fontSize: 10, fill: "var(--gerege-muted)" }} width={40} />
          <Tooltip />
          <Bar dataKey="value" fill="var(--gerege-blue)" radius={[2, 2, 0, 0]} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
