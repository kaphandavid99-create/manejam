-- AlterTable
ALTER TABLE "VotingPayment" ADD COLUMN     "candidateId" TEXT;

-- AddForeignKey
ALTER TABLE "VotingPayment" ADD CONSTRAINT "VotingPayment_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
