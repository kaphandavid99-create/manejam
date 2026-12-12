import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { StudentForm } from "@/components/school/student-form";
import { DeckCard, DeckHero, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Add student" };

export default async function NewStudentPage() {
  const { organization: org, organizationId } = await requireTenant("students:write");
  const classes = await db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <div className="space-y-6">
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Add student
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Register a new student and place them in a class."
        actions={
          <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/students" />}>
            <ArrowLeft className="size-4" /> Back to students
          </Button>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/school/students">Students</QuickAction>
          <QuickAction href="/school/teachers">Teachers</QuickAction>
          <QuickAction href="/school/academics">Academics</QuickAction>
          <QuickAction href="/school/attendance">Attendance</QuickAction>
          <QuickAction href="/school/examinations">Examinations</QuickAction>
          <QuickAction href="/school/fees">Fees</QuickAction>
        </div>
      </DeckHero>

      <DeckCard index="01 / Registration" title="Student details" subtitle={`${classes.length} class${classes.length === 1 ? "" : "es"} available for placement`}>
        <StudentForm classes={classes} />
      </DeckCard>
    </div>
  );
}
