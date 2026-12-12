"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle } from "lucide-react";
import { ReactNode } from "react";

export type AnalyticsStat = {
  label: string;
  value: string | number;
  change?: {
    value: number;
    type: "increase" | "decrease";
  };
  hint?: string;
  icon?: ReactNode;
};

export function AnalyticsGrid({ stats }: { stats: AnalyticsStat[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, i) => (
        <Card key={i} className="relative overflow-hidden">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <p className="mt-2 text-2xl font-bold sm:text-3xl">{stat.value}</p>
                {stat.hint && <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>}
              </div>
              {stat.change && (
                <div className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                  stat.change.type === "increase"
                    ? "bg-green-500/10 text-green-600"
                    : "bg-red-500/10 text-red-600"
                }`}>
                  {stat.change.type === "increase" ? (
                    <TrendingUp className="size-4" />
                  ) : (
                    <TrendingDown className="size-4" />
                  )}
                  <span className="text-sm font-medium">{stat.change.value}%</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function AlertCard({ title, description, severity = "warning" }: {
  title: string;
  description: string;
  severity?: "warning" | "error" | "success";
}) {
  const colors = {
    warning: "border-yellow-200 bg-yellow-50 text-yellow-900",
    error: "border-red-200 bg-red-50 text-red-900",
    success: "border-green-200 bg-green-50 text-green-900",
  };

  const icons = {
    warning: <AlertCircle className="size-5" />,
    error: <AlertCircle className="size-5" />,
    success: <CheckCircle className="size-5" />,
  };

  return (
    <div className={`flex gap-4 rounded-lg border p-4 ${colors[severity]}`}>
      <div className="flex-shrink-0">{icons[severity]}</div>
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="mt-1 text-sm opacity-90">{description}</p>
      </div>
    </div>
  );
}

export function ModernPanel({ title, description, children, action }: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action && (
            <Button variant="ghost" size="sm" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
