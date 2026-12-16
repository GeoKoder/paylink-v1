-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "payerEmail" TEXT;

-- Backfill: payments completed before this migration have no paidAt, so use the last update time.
UPDATE "Payment" SET "paidAt" = "updatedAt" WHERE "status" = 'completed' AND "paidAt" IS NULL;
