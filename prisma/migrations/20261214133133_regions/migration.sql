-- DropIndex
DROP INDEX "MonthlyEvent_game_month_key";

-- AlterTable
ALTER TABLE "LanEvent" ADD COLUMN     "organizerUserId" TEXT,
ADD COLUMN     "region" TEXT NOT NULL DEFAULT 'RE',
ADD COLUMN     "resultsSubmittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "MonthlyEvent" ADD COLUMN     "region" TEXT NOT NULL DEFAULT 'RE';

-- AlterTable
ALTER TABLE "RankingEntry" ADD COLUMN     "region" TEXT NOT NULL DEFAULT 'RE';

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyEvent_game_month_region_key" ON "MonthlyEvent"("game", "month", "region");

-- CreateIndex
CREATE INDEX "RankingEntry_game_region_score_idx" ON "RankingEntry"("game", "region", "score");

-- AddForeignKey
ALTER TABLE "LanEvent" ADD CONSTRAINT "LanEvent_organizerUserId_fkey" FOREIGN KEY ("organizerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill : région du classement = région de la structure (équipes) ou du joueur (1v1)
-- (les profils stockent un libellé : « Métropole » → FR, le reste de l'océan Indien → RE)
UPDATE "RankingEntry" e SET "region" = CASE WHEN s."region" IN ('FR', 'Métropole') THEN 'FR' ELSE 'RE' END FROM "Roster" r JOIN "Structure" s ON s."id" = r."structureId" WHERE r."id" = e."entityId";
UPDATE "RankingEntry" e SET "region" = CASE WHEN u."region" IN ('FR', 'Métropole') THEN 'FR' ELSE 'RE' END FROM "User" u WHERE u."id" = e."entityId";
