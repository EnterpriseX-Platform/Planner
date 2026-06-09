-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "planeIssueUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
