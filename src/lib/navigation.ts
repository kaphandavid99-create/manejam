import type { OrganizationType } from "@/generated/prisma/enums";
import type { Permission } from "@/lib/permissions";

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  scope: "ALL" | "SCHOOL" | "BUSINESS";
  module?: string;
  anyOf: readonly Permission[];
};

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: "LayoutDashboard", scope: "ALL", anyOf: [] },
  // School
  { label: "School home", href: "/school", icon: "School", scope: "SCHOOL", anyOf: ["students:read", "teachers:read", "academics:read", "attendance:read", "exams:read", "fees:read", "reports:read"] },
  { label: "Students", href: "/school/students", icon: "GraduationCap", scope: "SCHOOL", module: "students", anyOf: ["students:read"] },
  { label: "Teachers", href: "/school/teachers", icon: "Users", scope: "SCHOOL", module: "teachers", anyOf: ["teachers:read"] },
  { label: "Academics", href: "/school/academics", icon: "BookOpen", scope: "SCHOOL", module: "academics", anyOf: ["academics:read"] },
  { label: "Attendance", href: "/school/attendance", icon: "CalendarCheck", scope: "SCHOOL", module: "attendance", anyOf: ["attendance:read"] },
  { label: "Examinations", href: "/school/examinations", icon: "ClipboardList", scope: "SCHOOL", module: "examinations", anyOf: ["exams:read"] },
  { label: "School fees", href: "/school/fees", icon: "Wallet", scope: "SCHOOL", module: "fees", anyOf: ["fees:read"] },
  // Business
  { label: "Products", href: "/business/products", icon: "Package", scope: "BUSINESS", module: "inventory", anyOf: ["products:read"] },
  { label: "Stocktake", href: "/business/stocktake", icon: "ClipboardCheck", scope: "BUSINESS", module: "inventory", anyOf: ["products:read"] },
  { label: "Point of sale", href: "/business/pos", icon: "ShoppingCart", scope: "BUSINESS", module: "sales", anyOf: ["pos:use"] },
  { label: "Sales", href: "/business/sales", icon: "Receipt", scope: "BUSINESS", module: "sales", anyOf: ["sales:read"] },
  { label: "Purchases", href: "/business/purchases", icon: "Truck", scope: "BUSINESS", module: "purchases", anyOf: ["purchases:read"] },
  { label: "Customers", href: "/business/customers", icon: "UserRound", scope: "BUSINESS", module: "customers", anyOf: ["customers:read"] },
  { label: "Expenses", href: "/business/expenses", icon: "CreditCard", scope: "BUSINESS", module: "expenses", anyOf: ["expenses:read"] },
  { label: "Employees", href: "/business/employees", icon: "Briefcase", scope: "BUSINESS", module: "employees", anyOf: ["employees:read"] },
  { label: "Finance", href: "/business/finance", icon: "Landmark", scope: "BUSINESS", module: "finance", anyOf: ["finance:read"] },
  // Shared
  { label: "Voting", href: "/voting", icon: "Vote", scope: "ALL", module: "voting", anyOf: ["voting:read"] },
  { label: "Reports", href: "/reports", icon: "BarChart3", scope: "ALL", anyOf: ["reports:read"] },
  { label: "Help & Guides", href: "/help", icon: "BookOpen", scope: "ALL", anyOf: [] },
  { label: "Settings", href: "/settings", icon: "Settings", scope: "ALL", anyOf: ["org:manage"] },
];

export function visibleNavItems(
  items: readonly NavItem[],
  orgType: OrganizationType,
  activeModules: readonly string[],
  can: (p: Permission) => boolean,
): NavItem[] {
  return items.filter((item) => {
    if (item.scope === "SCHOOL" && !(orgType === "SCHOOL" || orgType === "HYBRID")) return false;
    if (item.scope === "BUSINESS" && !(orgType === "BUSINESS" || orgType === "HYBRID")) return false;
    if (item.module && !activeModules.includes(item.module)) return false;
    return item.anyOf.length === 0 || item.anyOf.some(can);
  });
}
