-- CreateTable
CREATE TABLE "UsabilityResponse" (
    "id" TEXT NOT NULL,
    "participantCode" TEXT NOT NULL,
    "taskOrder" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "answers" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsabilityResponse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UsabilityResponse_participantCode_idx" ON "UsabilityResponse"("participantCode");

