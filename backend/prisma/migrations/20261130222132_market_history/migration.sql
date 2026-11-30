-- AlterTable
ALTER TABLE "killmails" ADD COLUMN     "values_settled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "market_history" (
    "type_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "average" DOUBLE PRECISION,

    CONSTRAINT "market_history_pkey" PRIMARY KEY ("type_id","date")
);

-- CreateIndex
CREATE INDEX "killmails_values_settled_idx" ON "killmails"("values_settled");
