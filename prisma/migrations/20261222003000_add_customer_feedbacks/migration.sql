-- Additive migration for Customer App Feedbacks
CREATE TABLE IF NOT EXISTS "CustomerFeedback" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "customerName" TEXT NOT NULL,
  "customerEmail" TEXT NOT NULL,
  "customerMobile" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CustomerFeedback_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CustomerFeedback_userId_fkey'
  ) THEN
    ALTER TABLE "CustomerFeedback"
      ADD CONSTRAINT "CustomerFeedback_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "CustomerFeedback_userId_createdAt_idx"
  ON "CustomerFeedback"("userId", "createdAt");

CREATE INDEX IF NOT EXISTS "CustomerFeedback_status_createdAt_idx"
  ON "CustomerFeedback"("status", "createdAt");
