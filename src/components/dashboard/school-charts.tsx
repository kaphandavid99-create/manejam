"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const money = (v: number) => `${compact.format(v)}`;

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

export function AttendanceTrendChart({ data }: { data: { label: string; present: number; absent: number }[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="att-present" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="att-absent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--destructive)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--destructive)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} interval={1} />
          <YAxis {...axis} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [`${v}%`, name === "present" ? "Present" : "Absent"]} />
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => (v === "present" ? "Present" : "Absent")} />
          <Area type="monotone" dataKey="present" stroke="var(--chart-2)" strokeWidth={2} fill="url(#att-present)" />
          <Area type="monotone" dataKey="absent" stroke="var(--destructive)" strokeWidth={2} fill="url(#att-absent)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClassDistributionChart({ data }: { data: { name: string; students: number }[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid {...grid} horizontal={false} />
          <XAxis type="number" {...axis} allowDecimals={false} />
          <YAxis type="category" dataKey="name" {...axis} width={64} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
          <Bar dataKey="students" fill="var(--chart-1)" radius={[0, 5, 5, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CollectionTrendChart({ data }: { data: { label: string; amount: number }[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="collected" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.4} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} />
          <YAxis {...axis} tickFormatter={(v: number) => money(v)} width={52} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v === undefined ? "" : `${v.toLocaleString()} collected`, "Fees"]} cursor={{ stroke: "var(--border)" }} />
          <Area type="monotone" dataKey="amount" stroke="var(--chart-2)" strokeWidth={2} fill="url(#collected)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const METHOD_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  MTN_MOMO: "MTN MoMo",
  QUATAPAY: "QuataPay",
  ORANGE_MONEY: "Orange Money",
  CARD: "Card",
  CREDIT: "Credit",
  OTHER: "Other",
};

export function MethodDonut({ data }: { data: { method: string; amount: number }[] }) {
  const total = data.reduce((n, d) => n + d.amount, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-40 w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="amount" nameKey="method" innerRadius={52} outerRadius={78} paddingAngle={3} strokeWidth={0}>
              {data.map((_, i) => <Cell key={i} fill={METHOD_COLORS[i % METHOD_COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [`${Number(v).toLocaleString()}`, METHOD_LABELS[String(name)] ?? String(name)]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-lg font-semibold leading-none">{money(total)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">this month</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.method} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: METHOD_COLORS[i % METHOD_COLORS.length] }} />
            <span className="truncate text-muted-foreground">{METHOD_LABELS[d.method] ?? d.method}</span>
            <span className="ml-auto font-medium tabular-nums">{total ? Math.round((d.amount / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreGauge({ value }: { value: number }) {
  return (
    <div className="relative h-36 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart cx="50%" cy="100%" innerRadius="72%" outerRadius="100%" data={[{ value }]} startAngle={180} endAngle={0}>
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={6} fill="var(--chart-2)" />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 bottom-1 text-center">
        <p className="text-3xl font-semibold tabular-nums">{value}<span className="text-base text-muted-foreground">%</span></p>
        <p className="text-xs text-muted-foreground">average score</p>
      </div>
    </div>
  );
}
