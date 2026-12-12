import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight, BarChart3, Package, Plus, Receipt, ShoppingCart, TrendingUp, Users,
} from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { getBusinessStats, getSchoolStats } from "@/lib/services/dashboard";
import { daysUntil, formatDate, formatMoney } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/dashboard/widgets";
import { DeckCard, DeckHero, DeltaBadge, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { PaymentMethodDonut, RankedBars, SalesTrendChart } from "@/components/dashboard/business-charts";
import { TrendChart } from "@/components/dashboard/trend-chart";

export const metadata = { title: "Overview" };

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hour12: false }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const pctChange = (curr: number, prev: number) =>
  prev > 0 ? Math.round(((curr - prev) / prev) * 100) : curr > 0 ? 100 : 0;

export default async function DashboardPage() {
  const { user, organization: org, organizationId, role } = await requireTenant();
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const has = (m: string) => org.activeModules.includes(m);
  const money = (v: string | number) => formatMoney(String(v), org.currency);

  const isSchool = org.type === "SCHOOL" || org.type === "HYBRID";
  const isBusiness = org.type === "BUSINESS" || org.type === "HYBRID";
  const showSchool = isSchool && has("students") && can("students:read");
  const showFees = isSchool && has("fees") && can("fees:read");
  const showBusiness = isBusiness && has("sales") && can("sales:read");

  const [school, business, subscription, members] = await Promise.all([
    showSchool || showFees ? getSchoolStats(organizationId, org.timezone) : null,
    showBusiness ? getBusinessStats(organizationId) : null,
    can("billing:manage") ? db.subscription.findUnique({ where: { organizationId }, include: { plan: true } }) : null,
    can("members:manage") ? db.organizationMember.count({ where: { organizationId, isActive: true } }) : null,
  ]);

  const trialDays = subscription?.status === "TRIALING" && subscription.trialEndsAt ? daysUntil(subscription.trialEndsAt) : null;
  const nothing = !school && !business;
  const monthDelta = business
    ? pctChange(Number(business.monthSales), Number(business.prevMonthSales))
    : 0;

  return (
    <div className="space-y-6">
      {business && (
        <>
          {/* ── Command deck hero ─────────────────────────────── */}
          <DeckHero
            eyebrow="Business command deck"
            title={
              <>
                {greeting(org.timezone)}, {user.firstName ?? "there"}
                <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
              </>
            }
            subtitle={
              <span className="inline-flex items-center gap-2">
                {formatDate(new Date(), org.timezone, org.dateFormat)}
                {business.todayCount > 0 && (
                  <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    ● {business.todayCount} sale{business.todayCount === 1 ? "" : "s"} today
                  </span>
                )}
              </span>
            }
            actions={
              <>
                {can("pos:use") && (
                  <Button size="sm" className="gap-1.5" render={<Link href="/business/pos" />}>
                    <ShoppingCart className="size-4" /> New sale
                  </Button>
                )}
                {can("expenses:write") && (
                  <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/expenses" />}>
                    <Plus className="size-4" /> Expense
                  </Button>
                )}
                <Button size="sm" variant="outline" className="gap-1.5 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href="/reports" />}>
                  <BarChart3 className="size-4" /> Reports
                </Button>
              </>
            }
            stats={
              <>
                <HeroStat
                  label="Sales today"
                  value={money(business.todaySales)}
                  hint={`${business.todayCount} transaction${business.todayCount === 1 ? "" : "s"}`}
                  spark={business.salesSpark.slice(-7)}
                />
                <HeroStat
                  label="Sales this month"
                  value={money(business.monthSales)}
                  hint={`${business.monthCount} sales · avg ${money(business.avgSale)}`}
                  delta={{ value: monthDelta }}
                  spark={business.salesSpark}
                />
                <HeroStat
                  label="Net position"
                  value={money(business.netPosition)}
                  hint={`after ${money(business.monthExpenses)} expenses`}
                />
                <HeroStat
                  label="Stock value"
                  value={money(business.stockValue)}
                  hint={`${business.productCount} active products`}
                />
              </>
            }
          >
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
              {[
                ["POS", "/business/pos", can("pos:use")],
                ["Sales", "/business/sales", can("sales:read")],
                ["Products", "/business/products", can("products:read")],
                ["Purchases", "/business/purchases", can("purchases:read")],
                ["Customers", "/business/customers", can("customers:read")],
                ["Expenses", "/business/expenses", can("expenses:read")],
                ["Employees", "/business/employees", can("employees:read")],
                ["Finance", "/business/finance", can("finance:read")],
              ].filter(([, , ok]) => ok).map(([label, href]) => (
                <QuickAction key={href as string} href={href as string}>
                  {label as string}
                </QuickAction>
              ))}
            </div>
          </DeckHero>

          {trialDays !== null && (
            <div className="flex items-center justify-between rounded-xl border border-brand/40 bg-brand/5 p-4 text-sm">
              <span>Your trial ends in <strong>{trialDays}</strong> day{trialDays === 1 ? "" : "s"}.</span>
              <Link href="/settings/billing" className="font-medium text-primary underline">View plans</Link>
            </div>
          )}

          {/* ── Bento analytics grid ──────────────────────────── */}
          <div className="grid gap-4 lg:grid-cols-3">
            <DeckCard
              index="01 / Revenue"
              title="Sales pulse"
              subtitle="Last 14 days"
              action={
                <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/business/sales" />}>
                  All sales <ArrowUpRight className="size-3.5" />
                </Button>
              }
              className="lg:col-span-2"
            >
              <SalesTrendChart data={business.salesTrend} />
              <div className="mt-3 grid grid-cols-3 gap-3 border-t pt-4">
                <MiniStat label="Today" value={money(business.todaySales)} />
                <MiniStat label="This month" value={money(business.monthSales)} />
                <MiniStat label="This year" value={money(business.yearSales)} />
              </div>
            </DeckCard>

            <DeckCard index="02 / Cash flow" title="Payment methods" subtitle="Share of this month's sales">
              {business.paymentMethods.length === 0 ? (
                <Empty>No payments recorded this month.</Empty>
              ) : (
                <PaymentMethodDonut data={business.paymentMethods} />
              )}
            </DeckCard>

            <DeckCard index="03 / Spending" title="Expenses by category" subtitle="This month">
              {business.expenseBreakdown.length === 0 ? (
                <Empty>No expenses recorded this month.</Empty>
              ) : (
                <RankedBars
                  data={business.expenseBreakdown.map((e) => ({ label: e.label, value: e.amount }))}
                />
              )}
              <div className="mt-4 flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-3">
                <span className="text-xs font-medium text-muted-foreground">Total spent</span>
                <span className="font-display text-lg font-semibold tabular-nums">{money(business.monthExpenses)}</span>
              </div>
            </DeckCard>

            <DeckCard index="04 / Demand" title="Best sellers" subtitle="Units sold this month">
              {business.topProducts.length === 0 ? (
                <Empty>No sales yet this month.</Empty>
              ) : (
                <RankedBars
                  data={business.topProducts.map((p) => ({ label: p.name, value: p.quantity }))}
                />
              )}
            </DeckCard>

            <DeckCard index="05 / Mix" title="Sales by category" subtitle="Units sold this month">
              {business.topCategories.length === 0 ? (
                <Empty>No categorized sales yet.</Empty>
              ) : (
                <RankedBars
                  data={business.topCategories.map((c) => ({ label: c.label, value: c.quantity }))}
                />
              )}
            </DeckCard>

            <DeckCard
              index="06 / Inventory"
              title="Stock health"
              subtitle={`${business.lowStockCount} item${business.lowStockCount === 1 ? "" : "s"} at or below minimum`}
              action={
                <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/business/stocktake" />}>
                  Stocktake <ArrowUpRight className="size-3.5" />
                </Button>
              }
              className="lg:col-span-2"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-3">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Package className="size-4" /> Inventory value
                    </span>
                    <span className="font-display text-lg font-semibold tabular-nums">{money(business.stockValue)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-3">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Users className="size-4" /> Customers
                    </span>
                    <span className="font-display text-lg font-semibold tabular-nums">{business.customers.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-3">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Receipt className="size-4" /> Team
                    </span>
                    <span className="font-display text-lg font-semibold tabular-nums">{business.employees.toLocaleString()}</span>
                  </div>
                </div>
                <div>
                  {business.lowStock.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                      All products are sufficiently stocked.
                    </p>
                  ) : (
                    <ul className="divide-y rounded-xl border">
                      {business.lowStock.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                          <span className="truncate font-medium">{p.name}</span>
                          <Badge variant={p.quantity === 0 ? "destructive" : "secondary"} className="shrink-0 tabular-nums">
                            {p.quantity} left · min {p.minStock}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </DeckCard>

            <DeckCard
              index="07 / Ledger"
              title="Recent sales"
              subtitle="Latest transactions"
              action={
                <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/business/sales" />}>
                  View all <ArrowUpRight className="size-3.5" />
                </Button>
              }
              className="lg:col-span-3"
              bodyClassName="p-0"
            >
              {business.recentSales.length === 0 ? (
                <div className="p-5"><Empty>No sales recorded yet.</Empty></div>
              ) : (
                <ul className="divide-y">
                  {business.recentSales.map((s) => (
                    <li key={s.id}>
                      <Link href={`/business/sales/${s.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/50">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{s.number}</p>
                          <p className="text-xs text-muted-foreground">
                            {s.customer} · {s.items} item{s.items === 1 ? "" : "s"} · {formatDate(s.createdAt, org.timezone, org.dateFormat)}
                          </p>
                        </div>
                        <span className="shrink-0 font-display font-semibold tabular-nums">{money(s.total)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </DeckCard>
          </div>
        </>
      )}

      {/* ── School section (school & hybrid orgs) ────────────── */}
      {school && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
              <TrendingUp className="size-4 text-brand" /> School pulse
            </h2>
            <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school" />}>
              School home <ArrowUpRight className="size-3.5" />
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {showSchool && (
              <DeckCard index="S·01" title="Active students" bodyClassName="py-4">
                <p className="font-display text-3xl font-semibold tabular-nums">{school.activeStudents.toLocaleString()}</p>
              </DeckCard>
            )}
            {showSchool && can("attendance:read") && (
              <DeckCard index="S·02" title="Attendance today" bodyClassName="py-4">
                <p className="font-display text-3xl font-semibold tabular-nums">
                  {school.attendance.rate === null ? "—" : `${school.attendance.rate}%`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {school.attendance.marked ? `${school.attendance.present} present, ${school.attendance.absent} absent` : "Not recorded yet"}
                </p>
              </DeckCard>
            )}
            {showFees && (
              <DeckCard index="S·03" title="Outstanding fees" bodyClassName="py-4">
                <p className="font-display text-3xl font-semibold tabular-nums">{money(school.outstandingFees)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{school.debtors} unpaid or partial</p>
              </DeckCard>
            )}
            {showFees && (
              <DeckCard index="S·04" title="Collected this month" bodyClassName="py-4">
                <p className="font-display text-3xl font-semibold tabular-nums">{money(school.collectedThisMonth)}</p>
              </DeckCard>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {showSchool && can("attendance:read") && (
              <DeckCard index="S·05" title="Attendance rate" subtitle="Last 7 days">
                <TrendChart data={school.attendanceTrend} suffix="%" />
              </DeckCard>
            )}
            {showFees && (
              <DeckCard index="S·06" title="Recent payments">
                {school.recentPayments.length === 0 ? <Empty>No payments recorded yet.</Empty> : (
                  <ul className="divide-y text-sm">
                    {school.recentPayments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-2">
                        <span>{p.student}<span className="block text-xs text-muted-foreground">{p.receipt} · {formatDate(p.paidAt, org.timezone, org.dateFormat)}</span></span>
                        <span className="font-medium">{money(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </DeckCard>
            )}
          </div>
        </section>
      )}

      {nothing && (
        <div className="grid gap-4 sm:grid-cols-3">
          <DeckCard title="Your role" bodyClassName="py-4">
            <Badge variant="secondary">{role.replace("_", " ")}</Badge>
          </DeckCard>
          {members !== null && (
            <DeckCard title="Team members" bodyClassName="py-4">
              <p className="font-display text-3xl font-semibold tabular-nums">{members}</p>
            </DeckCard>
          )}
          {subscription && (
            <DeckCard title="Plan" bodyClassName="py-4">
              <p className="font-display text-2xl font-semibold">{subscription.plan.name}</p>
            </DeckCard>
          )}
        </div>
      )}

      {business && can("voting:read") && has("voting") && (
        <DeckCard
          index="08 / Engagement"
          title="Voting & polls"
          subtitle="Run elections, polls and paid votes"
          action={
            <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/voting" />}>
              Voting hub <ArrowUpRight className="size-3.5" />
            </Button>
          }
        >
          <p className="text-sm text-muted-foreground">
            Create and manage voting events, monitor live results and track paid-vote revenue from the voting dashboard.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <QuickAction href="/voting">Open voting dashboard</QuickAction>
            <QuickAction href="/voting/new">New event</QuickAction>
          </div>
        </DeckCard>
      )}
    </div>
  );
}
