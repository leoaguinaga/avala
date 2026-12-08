-- CreateTable
CREATE TABLE "demo_requests" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "organization" VARCHAR(120) NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "phone" VARCHAR(9) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "size" VARCHAR(20) NOT NULL,
    "interests" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledAt" TIMESTAMP(3),

    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demo_requests_createdAt_idx" ON "demo_requests"("createdAt");

