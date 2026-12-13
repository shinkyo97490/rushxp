-- AlterEnum
ALTER TYPE "StructureStatus" ADD VALUE 'CLOSED';

-- AlterTable
ALTER TABLE "Structure" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "successorId" TEXT;

-- AddForeignKey
ALTER TABLE "Structure" ADD CONSTRAINT "Structure_successorId_fkey" FOREIGN KEY ("successorId") REFERENCES "Structure"("id") ON DELETE SET NULL ON UPDATE CASCADE;

