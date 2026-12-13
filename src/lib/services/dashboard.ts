import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { todayInZone } from "@/lib/actions";

const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const startOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function lastDays(n: number) {
  const today = startOfDay();
  return Array.from({ length: n }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i)));
}

const dec = (v: Prisma.Decimal | null | undefined) => (v ?? new Prisma.Decimal(0));

export async function getSchoolStats(organizationId: string, timeZone: string) {
  // Attendance dates are stored as UTC-midnight DATE values for the org's calendar day.
  const today = todayInZone(timeZone);
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() - (6 - i) * 86_400_000));
  const utcKey = (d: Date) => d.toISOString().slice(0, 10);
  const [activeStudents, todayAtt, weekAtt, fees, collected, recentPayments] = await Promise.all([
    db.student.count({ where: { organizationId, status: "ACTIVE", deletedAt: null } }),
    db.attendance.groupBy({ by: ["status"], where: { organizationId, date: today }, _count: true }),
    db.attendance.groupBy({ by: ["date", "status"], where: { organizationId, date: { gte: days[0] } }, _count: true }),
    db.studentFee.aggregate({
      where: { organizationId, status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { amountDue: true, discount: true, scholarship: true, amountPaid: true },
      _count: true,
    }),
    db.payment.aggregate({ where: { organizationId, paidAt: { gte: startOfMonth() } }, _sum: { amount: true } }),
    db.payment.findMany({
      where: { organizationId },
      orderBy: { paidAt: "desc" },
      take: 5,
      include: { studentFee: { include: { student: { select: { firstName: true, lastName: true } } } } },
    }),
  ]);

  const countOf = (s: string) => todayAtt.find((a) => a.status === s)?._count ?? 0;
  const marked = todayAtt.reduce((n, a) => n + a._count, 0);
  const present = countOf("PRESENT") + countOf("LATE");

  const trend = days.map((d) => {
    const rows = weekAtt.filter((r) => utcKey(r.date) === utcKey(d));
    const total = rows.reduce((n, r) => n + r._count, 0);
    const ok = rows.filter((r) => r.status === "PRESENT" || r.status === "LATE").reduce((n, r) => n + r._count, 0);
    return { label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, value: total ? Math.round((ok / total) * 100) : 0 };
  });

  const s = fees._sum;
  const outstanding = dec(s.amountDue).minus(dec(s.discount)).minus(dec(s.scholarship)).minus(dec(s.amountPaid));

  return {
    activeStudents,
    attendance: { marked, present, absent: countOf("ABSENT"), rate: marked ? Math.round((present / marked) * 100) : null },
    attendanceTrend: trend,
    outstandingFees: outstanding.toString(),
    debtors: fees._count,
    collectedThisMonth: dec(collected._sum.amount).toString(),
    recentPayments: recentPayments.map((p) => ({
      id: p.id,
      receipt: p.receiptNumber,
      student: `${p.studentFee.student.firstName} ${p.studentFee.student.lastName}`,
      amount: p.amount.toString(),
      paidAt: p.paidAt,
    })),
  };
}

export async function getSchoolOverview(organizationId: string, timeZone: string) {
  const today = todayInZone(timeZone);
  const monthStart = startOfMonth();
  const days14 = Array.from({ length: 14 }, (_, i) => new Date(today.getTime() - (13 - i) * 86_400_000));
  const months6 = Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() - (5 - i), 1));
  const notDeleted = { organizationId, deletedAt: null };

  const academicYear = await db.academicYear.findFirst({
    where: { organizationId },
    orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
    select: { id: true, name: true },
  });

  const [
    activeStudents, totalStudents, newThisMonth, teachers,
    classes, enrollments, dayAtt, todayAtt,
    fees, payments6m, recentPayments,
    results, examinations, announcements,
  ] = await Promise.all([
    db.student.count({ where: { ...notDeleted, status: "ACTIVE" } }),
    db.student.count({ where: notDeleted }),
    db.student.count({ where: { ...notDeleted, enrolledAt: { gte: monthStart } } }),
    db.teacher.count({ where: { organizationId, isActive: true, deletedAt: null } }),
    db.schoolClass.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ level: "asc" }, { name: "asc" }],
      select: { id: true, name: true, level: true },
    }),
    academicYear
      ? db.enrollment.groupBy({ by: ["classId"], where: { organizationId, academicYearId: academicYear.id }, _count: true })
      : Promise.resolve([]),
    db.attendance.groupBy({ by: ["date", "status"], where: { organizationId, date: { gte: days14[0] } } , _count: true }),
    db.attendance.groupBy({ by: ["status"], where: { organizationId, date: today }, _count: true }),
    db.studentFee.aggregate({
      where: { organizationId, status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { amountDue: true, discount: true, scholarship: true, amountPaid: true },
      _count: true,
    }),
    db.payment.findMany({
      where: { organizationId, paidAt: { gte: months6[0] } },
      select: { amount: true, method: true, paidAt: true },
      orderBy: { paidAt: "asc" },
    }),
    db.payment.findMany({
      where: { organizationId },
      orderBy: { paidAt: "desc" },
      take: 5,
      include: { studentFee: { include: { student: { select: { firstName: true, lastName: true } } } } },
    }),
    db.studentResult.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: { score: true, examinationSubject: { select: { maxScore: true } } },
    }),
    db.examination.findMany({
      where: { organizationId, OR: [{ endDate: { gte: today } }, { endDate: null }] },
      orderBy: [{ startDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 6,
      select: {
        id: true, name: true, startDate: true, endDate: true,
        class: { select: { name: true } },
        term: { select: { name: true } },
      },
    }),
    db.announcement.findMany({
      where: { organizationId },
      orderBy: { publishedAt: "desc" },
      take: 4,
      select: { id: true, title: true, body: true, publishedAt: true },
    }),
  ]);

  // --- Attendance: 14-day trend + today breakdown ---
  const utcKey = (d: Date) => d.toISOString().slice(0, 10);
  const dayRows = days14.map((d) => {
    const rows = dayAtt.filter((r) => utcKey(r.date) === utcKey(d));
    const n = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + r._count, 0);
    const present = n("PRESENT") + n("LATE");
    const absent = n("ABSENT");
    const total = present + absent + n("EXCUSED");
    return {
      label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
      present: total ? Math.round((present / total) * 100) : 0,
      absent: total ? Math.round((absent / total) * 100) : 0,
    };
  });
  const tCount = (s: string) => todayAtt.find((a) => a.status === s)?._count ?? 0;
  const markedToday = todayAtt.reduce((n, a) => n + a._count, 0);
  const presentToday = tCount("PRESENT") + tCount("LATE");

  // --- Fees ---
  const fs = fees._sum;
  const outstanding = dec(fs.amountDue).minus(dec(fs.discount)).minus(dec(fs.scholarship)).minus(dec(fs.amountPaid));
  const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const collectedByMonth = new Map<string, number>();
  const methodTotals = new Map<string, number>();
  let collectedThisMonth = new Prisma.Decimal(0);
  for (const p of payments6m) {
    const amt = Number(p.amount);
    collectedByMonth.set(monthKey(p.paidAt), (collectedByMonth.get(monthKey(p.paidAt)) ?? 0) + amt);
    if (p.paidAt >= monthStart) {
      collectedThisMonth = collectedThisMonth.plus(p.amount);
      methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + amt);
    }
  }
  const collectionTrend = months6.map((m) => ({
    label: `${m.toLocaleString("en", { month: "short" })} '${String(m.getFullYear()).slice(2)}`,
    amount: Math.round(collectedByMonth.get(monthKey(m)) ?? 0),
  }));
  const methodBreakdown = [...methodTotals.entries()]
    .map(([method, amount]) => ({ method, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount);

  // --- Performance ---
  const pcts = results
    .map((r) => {
      const max = Number(r.examinationSubject.maxScore);
      return max > 0 ? (Number(r.score) / max) * 100 : null;
    })
    .filter((v): v is number => v !== null);
  const avgScore = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const bands = [
    { label: "Below 40", min: 0, max: 40, color: "bg-destructive/70" },
    { label: "40 – 59", min: 40, max: 60, color: "bg-amber-500/80" },
    { label: "60 – 74", min: 60, max: 75, color: "bg-sky-500/80" },
    { label: "75 – 89", min: 75, max: 90, color: "bg-brand/80" },
    { label: "90+", min: 90, max: 101, color: "bg-primary/80" },
  ].map((b) => ({ ...b, count: pcts.filter((p) => p >= b.min && p < b.max).length }));

  // --- Classes ---
  const countByClass = new Map(enrollments.map((e) => [e.classId, e._count]));
  const classDistribution = classes
    .map((c) => ({ name: c.name, students: countByClass.get(c.id) ?? 0 }))
    .filter((c) => c.students > 0)
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);

  return {
    academicYear: academicYear?.name ?? null,
    students: { active: activeStudents, total: totalStudents, newThisMonth },
    teachers,
    classes: classes.length,
    classDistribution,
    attendance: {
      marked: markedToday,
      present: presentToday,
      absent: tCount("ABSENT"),
      late: tCount("LATE"),
      excused: tCount("EXCUSED"),
      rate: markedToday ? Math.round((presentToday / markedToday) * 100) : null,
      trend: dayRows,
    },
    fees: {
      outstanding: outstanding.toString(),
      debtors: fees._count,
      collectedThisMonth: collectedThisMonth.toString(),
      trend: collectionTrend,
      methods: methodBreakdown,
    },
    performance: { avgScore, resultsCount: results.length, bands },
    examinations,
    announcements,
    recentPayments: recentPayments.map((p) => ({
      id: p.id,
      receipt: p.receiptNumber,
      student: `${p.studentFee.student.firstName} ${p.studentFee.student.lastName}`,
      amount: p.amount.toString(),
      paidAt: p.paidAt,
    })),
  };
}

export async function getBusinessStats(organizationId: string) {
  const days = lastDays(14);
  const monthStart = startOfMonth();
  const prevMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1);
  const yearStart = new Date(new Date().getFullYear(), 0, 1);
  const completed = { organizationId, status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] as ("COMPLETED" | "PARTIALLY_REFUNDED")[] } };
  const saleMonth = { ...completed, createdAt: { gte: monthStart } };

  const [
    recentSales, monthSalesAgg, prevMonthSalesAgg, yearSalesAgg,
    expenseByCategory, paymentMethods, stockByProduct, topItems, productCount,
    trackedProducts, monthItems, recentSaleRows, customerCount, employeeCount,
    expenseCategoryRows, productCategoryRows, productNames,
  ] = await Promise.all([
    db.sale.findMany({
      where: { ...completed, createdAt: { gte: days[0] } },
      select: { total: true, createdAt: true },
    }),
    db.sale.aggregate({ where: saleMonth, _sum: { total: true }, _count: true }),
    db.sale.aggregate({
      where: { ...completed, createdAt: { gte: prevMonthStart, lt: monthStart } },
      _sum: { total: true },
    }),
    db.sale.aggregate({ where: { ...completed, createdAt: { gte: yearStart } }, _sum: { total: true } }),
    db.expense.groupBy({
      by: ["categoryId"], where: { organizationId, deletedAt: null, incurredAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    db.salePayment.groupBy({
      by: ["method"], where: { organizationId, sale: saleMonth }, _sum: { amount: true },
    }),
    db.stock.groupBy({ by: ["productId"], where: { organizationId }, _sum: { quantity: true } }),
    db.saleItem.groupBy({
      by: ["productId"],
      where: { organizationId, sale: saleMonth },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    db.product.count({ where: { organizationId, deletedAt: null, isActive: true } }),
    db.product.findMany({
      where: { organizationId, deletedAt: null, isActive: true, trackStock: true },
      select: { id: true, name: true, minStock: true, purchasePrice: true },
    }),
    db.saleItem.groupBy({
      by: ["productId"],
      where: { organizationId, sale: saleMonth },
      _sum: { quantity: true },
    }),
    db.sale.findMany({
      where: { ...completed },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true, number: true, total: true, createdAt: true,
        customer: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    db.customer.count({ where: { organizationId, deletedAt: null } }),
    db.employee.count({ where: { organizationId, isActive: true, deletedAt: null } }),
    db.expenseCategory.findMany({
      where: { organizationId },
      select: { id: true, name: true },
    }),
    db.product.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, category: { select: { name: true } } },
    }),
    db.product.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, name: true },
    }),
  ]);

  const todayKey = dayKey(new Date());
  let todayTotal = new Prisma.Decimal(0);
  let todayCount = 0;
  const byDay = new Map<string, number>();
  for (const s of recentSales) {
    const k = dayKey(s.createdAt);
    byDay.set(k, (byDay.get(k) ?? 0) + Number(s.total));
    if (k === todayKey) {
      todayTotal = todayTotal.plus(s.total);
      todayCount++;
    }
  }
  const salesTrend = days.map((d) => ({ label: `${d.getDate()}/${d.getMonth() + 1}`, value: byDay.get(dayKey(d)) ?? 0 }));
  const salesSpark = salesTrend.map((p) => p.value);

  const monthSales = dec(monthSalesAgg._sum.total);
  const prevMonthSales = dec(prevMonthSalesAgg._sum.total);
  const yearSales = dec(yearSalesAgg._sum.total);
  const monthCount = monthSalesAgg._count;

  const monthExpensesTotal = expenseByCategory.reduce((n, e) => n + Number(e._sum.amount), 0);
  const expenseNames = new Map(expenseCategoryRows.map((c) => [c.id, c.name]));
  const expenseBreakdown = expenseByCategory
    .map((e) => ({
      label: e.categoryId ? (expenseNames.get(e.categoryId) ?? "Uncategorized") : "Uncategorized",
      amount: Math.round(Number(e._sum.amount)),
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const qty = new Map(stockByProduct.map((r) => [r.productId, r._sum.quantity ?? 0]));
  const lowStock = trackedProducts
    .map((p) => ({ ...p, quantity: qty.get(p.id) ?? 0 }))
    .filter((p) => p.quantity <= p.minStock)
    .sort((a, b) => a.quantity - b.quantity);
  const stockValue = trackedProducts.reduce(
    (n, p) => n + Math.max(0, qty.get(p.id) ?? 0) * Number(p.purchasePrice),
    0,
  );

  const productCategory = new Map(productCategoryRows.map((p) => [p.id, p.category?.name ?? "Uncategorized"]));
  const catTotals = new Map<string, number>();
  for (const it of monthItems) {
    const cat = productCategory.get(it.productId) ?? "Uncategorized";
    catTotals.set(cat, (catTotals.get(cat) ?? 0) + (it._sum.quantity ?? 0));
  }
  const topCategories = [...catTotals.entries()]
    .map(([label, quantity]) => ({ label, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const names = new Map(productNames.map((p) => [p.id, p.name]));
  const methodTotal = paymentMethods.reduce((n, m) => n + Number(m._sum.amount), 0);

  const METHOD_LABELS: Record<string, string> = {
    CASH: "Cash", BANK_TRANSFER: "Bank transfer", MTN_MOMO: "MTN MoMo", QUATAPAY: "QuataPay",
    ORANGE_MONEY: "Orange Money", CARD: "Card", CREDIT: "Credit", OTHER: "Other",
  };

  return {
    todaySales: todayTotal.toString(),
    todayCount,
    monthSales: monthSales.toString(),
    prevMonthSales: prevMonthSales.toString(),
    yearSales: yearSales.toString(),
    monthCount,
    monthExpenses: monthExpensesTotal ? new Prisma.Decimal(monthExpensesTotal).toString() : "0",
    netPosition: monthSales.minus(monthExpensesTotal).toString(),
    salesTrend,
    salesSpark,
    avgSale: monthCount ? Math.round(Number(monthSales) / monthCount) : 0,
    lowStockCount: lowStock.length,
    lowStock: lowStock.slice(0, 5),
    productCount,
    stockValue: Math.round(stockValue),
    customers: customerCount,
    employees: employeeCount,
    topProducts: topItems.map((t) => ({
      id: t.productId,
      name: names.get(t.productId) ?? "Unknown",
      quantity: t._sum.quantity ?? 0,
    })),
    topCategories,
    expenseBreakdown,
    paymentMethods: paymentMethods
      .map((m) => ({
        method: m.method,
        label: METHOD_LABELS[m.method] ?? m.method,
        amount: Math.round(Number(m._sum.amount)),
        pct: methodTotal ? Math.round((Number(m._sum.amount) / methodTotal) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount),
    recentSales: recentSaleRows.map((s) => ({
      id: s.id,
      number: s.number,
      total: s.total.toString(),
      items: s._count.items,
      customer: s.customer?.name ?? "Walk-in",
      createdAt: s.createdAt,
    })),
  };
}
