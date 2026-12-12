"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; value: number };

export function TrendChart({ data, kind = "bar", suffix = "" }: { data: Point[]; kind?: "bar" | "line"; suffix?: string }) {
  const common = { data, margin: { top: 8, right: 8, left: -12, bottom: 0 } };
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
      <YAxis tickLine={false} axisLine={false} fontSize={12} />
      <Tooltip formatter={(v) => `${v}${suffix}`} />
    </>
  );
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart {...common}>{axes}<Bar dataKey="value" fill="var(--color-primary)" radius={[4, 4, 0, 0]} /></BarChart>
        ) : (
          <LineChart {...common}>{axes}<Line dataKey="value" stroke="var(--color-primary)" strokeWidth={2} dot={false} /></LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
