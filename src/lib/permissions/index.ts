import type { MemberRole } from "@/generated/prisma/enums";

export const PERMISSIONS = [
  "org:manage",
  "members:manage",
  "billing:manage",
  "reports:read",
  "audit:read",
  // School
  "students:read",
  "students:write",
  "students:medical",
  "teachers:read",
  "teachers:write",
  "academics:read",
  "academics:write",
  "attendance:read",
  "attendance:write",
  "exams:read",
  "exams:write",
  "results:write",
  "fees:read",
  "fees:write",
  "announcements:write",
  // Business
  "products:read",
  "products:write",
  "inventory:write",
  "sales:read",
  "sales:write",
  "pos:use",
  "purchases:read",
  "purchases:write",
  "suppliers:manage",
  "customers:read",
  "customers:write",
  "expenses:read",
  "expenses:write",
  "finance:read",
  "employees:read",
  "employees:write",
  "payroll:read",
  "payroll:write",
  "leave:request",
  "leave:manage",
  // Voting
  "voting:read",
  "voting:write",
  "voting:finance",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: readonly Permission[] = PERMISSIONS;

const MANAGER_EXCLUDED: Permission[] = ["org:manage", "billing:manage", "payroll:write"];

export const ROLE_PERMISSIONS: Record<MemberRole, readonly Permission[]> = {
  OWNER: ALL,
  ADMIN: ALL.filter((p) => p !== "billing:manage"),
  MANAGER: ALL.filter((p) => !MANAGER_EXCLUDED.includes(p)),
  ACCOUNTANT: [
    "reports:read", "fees:read", "fees:write", "finance:read", "expenses:read", "expenses:write",
    "sales:read", "purchases:read", "customers:read", "payroll:read", "students:read",
    "voting:read", "voting:finance",
  ],
  TEACHER: [
    "students:read", "academics:read", "attendance:read", "attendance:write",
    "exams:read", "exams:write", "results:write", "announcements:write",
  ],
  STUDENT: ["academics:read", "attendance:read", "exams:read"],
  PARENT: ["attendance:read", "exams:read", "fees:read"],
  EMPLOYEE: ["leave:request"],
  HR_MANAGER: [
    "employees:read", "employees:write", "payroll:read", "payroll:write",
    "leave:manage", "leave:request", "reports:read",
  ],
  INVENTORY_MANAGER: [
    "products:read", "products:write", "inventory:write", "suppliers:manage",
    "purchases:read", "purchases:write", "reports:read",
  ],
  SALES_MANAGER: [
    "products:read", "sales:read", "sales:write", "pos:use", "customers:read",
    "customers:write", "reports:read",
  ],
};

export function roleHasPermission(role: MemberRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(role: MemberRole, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => roleHasPermission(role, p));
}
