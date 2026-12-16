-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('MARKET_REPORT', 'FUND_LP', 'DEAL', 'MACRO', 'TEMPLATE', 'OTHER');

-- CreateEnum
CREATE TYPE "DataSourceKind" AS ENUM ('MARKET_REPORT', 'LP_STATEMENT', 'DIRECT_DEAL', 'CO_INVEST', 'BANK_PROCESS', 'PUBLIC_COMPS', 'MACRO', 'OTHER');

-- CreateTable
CREATE TABLE "research_documents" (
    "id" TEXT NOT NULL,
    "category" "DocumentCategory" NOT NULL DEFAULT 'OTHER',
    "publisher" TEXT,
    "title" TEXT NOT NULL,
    "primaryIndustry" TEXT,
    "secondaryIndustry" TEXT,
    "period" TEXT,
    "periodEnd" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "dropboxPath" TEXT,
    "dropboxFileId" TEXT,
    "fileSize" INTEGER,
    "fileModifiedAt" TIMESTAMP(3),
    "summary" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "research_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_data_points" (
    "id" TEXT NOT NULL,
    "primaryIndustry" TEXT NOT NULL,
    "secondaryIndustry" TEXT,
    "metric" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT,
    "asOf" TIMESTAMP(3) NOT NULL,
    "sourceKind" "DataSourceKind" NOT NULL DEFAULT 'MARKET_REPORT',
    "sourceName" TEXT NOT NULL,
    "citation" TEXT,
    "documentId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "market_data_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comp_transactions" (
    "id" TEXT NOT NULL,
    "targetName" TEXT NOT NULL,
    "acquirer" TEXT,
    "announcedAt" TIMESTAMP(3) NOT NULL,
    "primaryIndustry" TEXT NOT NULL,
    "secondaryIndustry" TEXT,
    "dealType" "DealType",
    "sourceKind" "DataSourceKind" NOT NULL DEFAULT 'OTHER',
    "sourceName" TEXT,
    "enterpriseValue" DOUBLE PRECISION,
    "equityValue" DOUBLE PRECISION,
    "revenue" DOUBLE PRECISION,
    "ebitda" DOUBLE PRECISION,
    "evEbitda" DOUBLE PRECISION,
    "evRevenue" DOUBLE PRECISION,
    "revenueGrowth" DOUBLE PRECISION,
    "ebitdaGrowth" DOUBLE PRECISION,
    "ebitdaMargin" DOUBLE PRECISION,
    "fcfConversion" DOUBLE PRECISION,
    "recurringRevenuePct" DOUBLE PRECISION,
    "topCustomerPct" DOUBLE PRECISION,
    "totalLeverage" DOUBLE PRECISION,
    "seniorLeverage" DOUBLE PRECISION,
    "equityContribution" DOUBLE PRECISION,
    "interestCoverage" DOUBLE PRECISION,
    "debtSpreadBps" DOUBLE PRECISION,
    "debtCoupon" DOUBLE PRECISION,
    "debtOidPct" DOUBLE PRECISION,
    "ownershipPct" DOUBLE PRECISION,
    "targetGrossIrr" DOUBLE PRECISION,
    "targetGrossMoic" DOUBLE PRECISION,
    "holdYears" DOUBLE PRECISION,
    "citation" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comp_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_position_marks" (
    "id" TEXT NOT NULL,
    "manager" TEXT NOT NULL,
    "fundName" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "primaryIndustry" TEXT NOT NULL,
    "secondaryIndustry" TEXT,
    "asOf" TIMESTAMP(3) NOT NULL,
    "investmentDate" TIMESTAMP(3),
    "cost" DOUBLE PRECISION,
    "fairValue" DOUBLE PRECISION,
    "grossMoic" DOUBLE PRECISION,
    "grossIrr" DOUBLE PRECISION,
    "entryEvEbitda" DOUBLE PRECISION,
    "evEbitdaMark" DOUBLE PRECISION,
    "revenue" DOUBLE PRECISION,
    "ebitda" DOUBLE PRECISION,
    "ebitdaMargin" DOUBLE PRECISION,
    "netLeverage" DOUBLE PRECISION,
    "revenueGrowth" DOUBLE PRECISION,
    "ebitdaGrowth" DOUBLE PRECISION,
    "citation" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fund_position_marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "macro_observations" (
    "id" TEXT NOT NULL,
    "series" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "macro_observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dropbox_sync_runs" (
    "id" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "filesSeen" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "removed" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "dropbox_sync_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "research_documents_dropboxFileId_key" ON "research_documents"("dropboxFileId");

-- CreateIndex
CREATE INDEX "research_documents_category_idx" ON "research_documents"("category");

-- CreateIndex
CREATE INDEX "research_documents_primaryIndustry_secondaryIndustry_idx" ON "research_documents"("primaryIndustry", "secondaryIndustry");

-- CreateIndex
CREATE INDEX "research_documents_periodEnd_idx" ON "research_documents"("periodEnd");

-- CreateIndex
CREATE INDEX "market_data_points_primaryIndustry_secondaryIndustry_metric_idx" ON "market_data_points"("primaryIndustry", "secondaryIndustry", "metric", "asOf");

-- CreateIndex
CREATE INDEX "comp_transactions_primaryIndustry_secondaryIndustry_announc_idx" ON "comp_transactions"("primaryIndustry", "secondaryIndustry", "announcedAt");

-- CreateIndex
CREATE INDEX "fund_position_marks_primaryIndustry_secondaryIndustry_asOf_idx" ON "fund_position_marks"("primaryIndustry", "secondaryIndustry", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fund_position_marks_fundName_companyName_asOf_key" ON "fund_position_marks"("fundName", "companyName", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "macro_observations_series_date_key" ON "macro_observations"("series", "date");

-- AddForeignKey
ALTER TABLE "market_data_points" ADD CONSTRAINT "market_data_points_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "research_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

