import { db } from "../lib/db"

import { resetAirportState } from "../repositories/airport.repository"

export async function getAirportStatus() {
  const flights = await db.flight.findMany()

  return {
    queued: flights.filter((f) => f.status === "QUEUED").length,

    scheduled: flights.filter((f) => f.status === "SCHEDULED").length,

    unscheduled: flights.filter((f) => f.status === "UNSCHEDULED").length,

    cancelled: flights.filter((f) => f.status === "CANCELLED").length,

    // DB stores ARRIVAL/DEPARTURE; map to API terms TAKEOFF/LANDING
    takeoffs: flights.filter((f) => f.operationType === "DEPARTURE").length,

    landings: flights.filter((f) => f.operationType === "ARRIVAL").length,
  }
}

export async function getAirportDetailedStatus() {
  const flights = await db.flight.findMany({ include: { dependencies: true } })

  const runways = db.runway && typeof db.runway.findMany === "function"
    ? await db.runway.findMany({ where: { active: true } })
    : []

  const gates = db.gate && typeof db.gate.findMany === "function"
    ? await db.gate.findMany({ where: { active: true } })
    : []

  const scheduledFlights = flights.filter((f: any) => f.status === "SCHEDULED")

  const unscheduledList = flights
    .filter((f: any) => f.status === "UNSCHEDULED")
    .map((f: any) => ({ flightId: f.id, flightNumber: f.flightNumber, reason: f.unscheduledReason }))

  const runwayUsage = runways.map((r: any) => {
    const assigned = scheduledFlights.filter((f: any) => f.assignedRunwayId === r.id)

    return {
      id: r.id,
      name: r.name,
      lengthMeters: r.lengthMeters,
      active: r.active,
      assignedCount: assigned.length,
      assignedFlights: assigned.map((f: any) => ({ flightId: f.id, flightNumber: f.flightNumber, scheduledStart: f.scheduledStart, scheduledEnd: f.scheduledEnd })),
    }
  })

  const gateUsage = gates.map((g: any) => {
    const assigned = scheduledFlights.filter((f: any) => f.assignedGateId === g.id)

    return {
      id: g.id,
      name: g.name,
      active: g.active,
      assignedCount: assigned.length,
      assignedFlights: assigned.map((f: any) => ({ flightId: f.id, flightNumber: f.flightNumber, scheduledStart: f.scheduledStart, scheduledEnd: f.scheduledEnd })),
    }
  })

  const airportStateList = db.airportState && typeof (db as any).airportState.findMany === "function"
    ? await (db as any).airportState.findMany()
    : []

  const airportState = airportStateList && airportStateList.length > 0 ? airportStateList[0] : null

  return {
    queued: flights.filter((f) => f.status === "QUEUED").length,

    scheduled: scheduledFlights.length,

    unscheduled: unscheduledList.length,

    cancelled: flights.filter((f) => f.status === "CANCELLED").length,

    takeoffs: flights.filter((f) => f.operationType === "DEPARTURE").length,

    landings: flights.filter((f) => f.operationType === "ARRIVAL").length,

    runwayCount: runways.length,

    gateCount: gates.length,

    runways: runwayUsage,

    gates: gateUsage,

    unscheduledFlights: unscheduledList,

    scheduleCompletionTime: airportState?.scheduleCompletionTime ?? null,

    scheduleVersion: airportState?.currentScheduleVersion ?? null,

    resourceConstraints: {
      noRunways: runways.length === 0,
      noGates: gates.length === 0,
      insufficientCrew:
        typeof process.env.GROUND_CREW_COUNT !== "undefined" && Number(process.env.GROUND_CREW_COUNT) <= 0,
    },

    groundCrewCount:
      typeof process.env.GROUND_CREW_COUNT !== "undefined"
        ? Number(process.env.GROUND_CREW_COUNT)
        : null,
  }
}

export async function resetAirport() {
  await db.flightDependency.deleteMany()

  await db.flight.deleteMany()

  await resetAirportState()
}
