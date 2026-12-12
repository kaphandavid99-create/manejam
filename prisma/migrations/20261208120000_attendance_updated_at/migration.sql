-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Drop the temporary default; Prisma manages @updatedAt values.
ALTER TABLE "Attendance" ALTER COLUMN "updatedAt" DROP DEFAULT;
