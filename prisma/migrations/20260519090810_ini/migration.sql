-- CreateEnum
CREATE TYPE "FlightOperationType" AS ENUM ('ARRIVAL', 'DEPARTURE');

-- CreateEnum
CREATE TYPE "FlightPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "FlightStatus" AS ENUM ('QUEUED', 'SCHEDULED', 'UNSCHEDULED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Flight" (
    "id" TEXT NOT NULL,
    "flightNumber" TEXT NOT NULL,
    "operationType" "FlightOperationType" NOT NULL,
    "priority" "FlightPriority" NOT NULL,
    "status" "FlightStatus" NOT NULL DEFAULT 'QUEUED',
    "requiredRunwayLength" INTEGER,
    "operationDurationMinutes" INTEGER NOT NULL,
    "scheduledStart" TIMESTAMP(3),
    "scheduledEnd" TIMESTAMP(3),
    "unscheduledReason" TEXT,
    "assignedRunwayId" TEXT,
    "assignedGateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Flight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlightDependency" (
    "id" TEXT NOT NULL,
    "flightId" TEXT NOT NULL,
    "dependsOnFlightId" TEXT NOT NULL,

    CONSTRAINT "FlightDependency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Runway" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lengthMeters" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Runway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Gate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AirportState" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "lastScheduleGeneration" TIMESTAMP(3),
    "currentScheduleVersion" INTEGER NOT NULL DEFAULT 0,
    "scheduleCompletionTime" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AirportState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Flight_flightNumber_key" ON "Flight"("flightNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FlightDependency_flightId_dependsOnFlightId_key" ON "FlightDependency"("flightId", "dependsOnFlightId");

-- CreateIndex
CREATE UNIQUE INDEX "Runway_name_key" ON "Runway"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Gate_name_key" ON "Gate"("name");

-- AddForeignKey
ALTER TABLE "Flight" ADD CONSTRAINT "Flight_assignedRunwayId_fkey" FOREIGN KEY ("assignedRunwayId") REFERENCES "Runway"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Flight" ADD CONSTRAINT "Flight_assignedGateId_fkey" FOREIGN KEY ("assignedGateId") REFERENCES "Gate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlightDependency" ADD CONSTRAINT "FlightDependency_flightId_fkey" FOREIGN KEY ("flightId") REFERENCES "Flight"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlightDependency" ADD CONSTRAINT "FlightDependency_dependsOnFlightId_fkey" FOREIGN KEY ("dependsOnFlightId") REFERENCES "Flight"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
