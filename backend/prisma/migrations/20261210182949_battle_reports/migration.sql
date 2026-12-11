-- CreateTable
CREATE TABLE "battle_reports" (
    "id" TEXT NOT NULL,
    "ranges" JSONB NOT NULL,
    "ranges_hash" TEXT NOT NULL,
    "teams" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "battle_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "battle_reports_ranges_hash_key" ON "battle_reports"("ranges_hash");

