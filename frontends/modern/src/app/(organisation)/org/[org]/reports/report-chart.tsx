"use client";

/**
 * The report's bar chart, in its own module so recharts (≈100 KB) is fetched
 * only when a report that has a chart is run — see `next/dynamic` in page.tsx
 * and tests/first-load-weight.test.ts.
 */

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface ReportChartSeries {
  key: string;
  name: string;
}

export default function ReportChart({
  data,
  series,
  colours,
}: {
  data: Record<string, unknown>[];
  series: ReportChartSeries[];
  colours: readonly string[];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--gerege-border)" />
        <XAxis dataKey="__category" tick={{ fontSize: 11, fill: "var(--gerege-muted)" }} />
        <YAxis tick={{ fontSize: 11, fill: "var(--gerege-muted)" }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {series.map((entry, index) => (
          <Bar key={entry.key} dataKey={entry.key} name={entry.name} fill={colours[index % colours.length]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
