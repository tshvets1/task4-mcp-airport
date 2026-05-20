import { prisma } from "../lib/prisma"

export async function getRunways() {
  return prisma.runway.findMany({
    where: {
      active: true,
    },
  })
}

export async function getGates() {
  return prisma.gate.findMany({
    where: {
      active: true,
    },
  })
}

export async function updateAirportState(
  version: number,
) {
  return prisma.airportState.updateMany(
    {
      data: {
        currentScheduleVersion:
          version,

        lastScheduleGeneration:
          new Date(),

        scheduleCompletionTime:
          new Date(),
      },
    },
  )
}

export async function resetAirportState() {
  return prisma.airportState.updateMany(
    {
      data: {
        currentScheduleVersion: 0,

        lastScheduleGeneration: null,

        scheduleCompletionTime:
          null,
      },
    },
  )
}
