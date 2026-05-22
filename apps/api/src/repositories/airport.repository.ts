import { db } from "../lib/db"

export async function getRunways() {
  return db.runway.findMany({
    where: {
      active: true,
    },
  })
}

export async function getGates() {
  return db.gate.findMany({
    where: {
      active: true,
    },
  })
}

export async function updateAirportState(
  version: number,
) {
  return db.airportState.updateMany(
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
  return db.airportState.updateMany(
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

export async function getAirportState() {
  const list = await (db as any).airportState.findMany()

  return list && list.length > 0 ? list[0] : null
}
