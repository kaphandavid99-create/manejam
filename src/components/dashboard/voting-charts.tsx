"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  fontSize: 12,
  boxShadow: "0 4px 12px rgb(0 0 0 / 0.08)",
};

const axis = { tickLine: false, axisLine: false, fontSize: 11 } as const;
const grid = { strokeDasharray: "3 3", vertical: false, stroke: "var(--border)" } as const;

export function VotesTrendChart({ data }: { data: { label: string; votes: number }[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="vote-trend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.4} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} interval={1} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v) => [Number(v).toLocaleString(), "Votes cast"]}
            cursor={{ stroke: "var(--border)" }}
          />
          <Area type="monotone" dataKey="votes" stroke="var(--chart-2)" strokeWidth={2.5} fill="url(#vote-trend)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "var(--chart-2)",
  PAUSED: "var(--chart-3)",
  DRAFT: "var(--chart-4)",
  CLOSED: "var(--chart-5)",
  SUSPENDED: "var(--destructive)",
  ARCHIVED: "var(--chart-1)",
};

const STATUS_LABELS: Record<string, string> = {
  PUBLISHED: "Live",
  PAUSED: "Paused",
  DRAFT: "Draft",
  CLOSED: "Closed",
  SUSPENDED: "Suspended",
  ARCHIVED: "Archived",
};

export function StatusDonut({ data }: { data: { status: string; count: number }[] }) {
  const total = data.reduce((n, d) => n + d.count, 0);
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-40 w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="count" nameKey="status" innerRadius={48} outerRadius={72} paddingAngle={3} strokeWidth={0}>
              {data.map((d) => <Cell key={d.status} fill={STATUS_COLORS[d.status] ?? "var(--chart-3)"} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [Number(v), STATUS_LABELS[String(name)] ?? String(name)]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-xl font-semibold leading-none tabular-nums">{total}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">events</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.status} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLORS[d.status] ?? "var(--chart-3)" }} />
            <span className="truncate text-muted-foreground">{STATUS_LABELS[d.status] ?? d.status}</span>
            <span className="ml-auto font-medium tabular-nums">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EventBars({ data }: { data: { label: string; votes: number }[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid {...grid} horizontal={false} />
          <XAxis type="number" {...axis} allowDecimals={false} />
          <YAxis type="category" dataKey="label" {...axis} width={110} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
          <Bar dataKey="votes" fill="var(--chart-1)" radius={[0, 5, 5, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
