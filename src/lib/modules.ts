export type ModuleDef = { key: string; label: string; description: string; scope: "ALL" | "SCHOOL" | "BUSINESS" };

export const MODULES: readonly ModuleDef[] = [
  { key: "students", label: "Students", description: "Admissions, profiles and guardians", scope: "SCHOOL" },
  { key: "teachers", label: "Teachers", description: "Staff profiles and assignments", scope: "SCHOOL" },
  { key: "academics", label: "Academics", description: "Years, terms, classes and subjects", scope: "SCHOOL" },
  { key: "attendance", label: "Attendance", description: "Daily registers and reports", scope: "SCHOOL" },
  { key: "examinations", label: "Examinations", description: "Marks, grades and report cards", scope: "SCHOOL" },
  { key: "fees", label: "School fees", description: "Fee structures, payments and receipts", scope: "SCHOOL" },
  { key: "inventory", label: "Inventory", description: "Products, stock and warehouses", scope: "BUSINESS" },
  { key: "sales", label: "Sales & POS", description: "Point of sale and sales history", scope: "BUSINESS" },
  { key: "purchases", label: "Purchases", description: "Suppliers and purchase orders", scope: "BUSINESS" },
  { key: "customers", label: "Customers", description: "Profiles, credit and statements", scope: "BUSINESS" },
  { key: "expenses", label: "Expenses", description: "Expense tracking and categories", scope: "BUSINESS" },
  { key: "employees", label: "Employees", description: "HR, leave and payroll", scope: "BUSINESS" },
  { key: "finance", label: "Finance", description: "Profit & loss and cash flow", scope: "BUSINESS" },
  { key: "voting", label: "Voting", description: "Elections, polls and paid voting", scope: "ALL" },
];

export function modulesForType(type: "SCHOOL" | "BUSINESS" | "HYBRID" | "VOTING"): ModuleDef[] {
  return MODULES.filter((m) => m.scope === "ALL" || type === "HYBRID" || m.scope === type);
}
