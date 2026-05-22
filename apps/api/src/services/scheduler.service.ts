
import { generateSchedule } from "@airport/core"
import { env } from "@airport/shared"

import {
  getGates,
  getRunways,
  updateAirportState,
} from "../repositories/airport.repository"

import {
  clearScheduleAssignments,
  getActiveFlights,
  persistAssignments,
  persistUnscheduled,
} from "../repositories/flights.repository"

export async function generateAirportSchedule() {
  const flights = await getActiveFlights()

  const runways = await getRunways()

  const gates = await getGates()

  // Build lookup maps and human-friendly labels
  const flightById = new Map(flights.map((f) => [f.id, f]))

  // Gate labels: stable alphabetical order -> A1, A2, ...
  const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
  const gateIdToLabel = new Map<string, string>()
  for (let i = 0; i < sortedGates.length; i++) {
    gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
  }

  // Runway display names: assign famous scientist names deterministically
  const scientistNames = [
    "Leonardo da Vinci",
    "Isaac Newton",
    "Marie Curie",
    "Albert Einstein",
    "Nikola Tesla",
    "Galileo Galilei",
    "Ada Lovelace",
    "Charles Darwin",
    "Stephen Hawking",
    "Rosalind Franklin",
  ]

  const sortedRunways = [...runways].sort((a, b) => (a.id || "").localeCompare(b.id || ""))
  const runwayIdToName = new Map<string, string>()
  for (let i = 0; i < sortedRunways.length; i++) {
    runwayIdToName.set(sortedRunways[i].id, scientistNames[i % scientistNames.length])
  }

  const result = generateSchedule({
    flights: flights.map((flight) => ({
      id: flight.id,

      flightNumber: flight.flightNumber,

      priority: flight.priority,

      // Pass DB enum values through to core (shared types updated)
      operationType: flight.operationType,

      status: flight.status,

      requiredRunwayLength: flight.requiredRunwayLength,

      operationDurationMinutes: flight.operationDurationMinutes,

      createdAt: flight.createdAt,

      dependencies: flight.dependencies.map((d) => d.dependsOnFlightId),
    })),

    runways,

    gates,

    scheduleStartTime: new Date(),

    config: {
      groundCrewCount: env.GROUND_CREW_COUNT,

      takeoffSeparationMinutes: env.TAKEOFF_SEPARATION_MINUTES,

      landingSeparationMinutes: env.LANDING_SEPARATION_MINUTES,

      mixedOperationSeparationMinutes:
        env.MIXED_OPERATION_SEPARATION_MINUTES,

      gateTurnaroundMinutes: env.GATE_TURNAROUND_MINUTES,

      dependencyBufferMinutes: env.DEPENDENCY_BUFFER_MINUTES,

      maxSchedulingHorizonHours: env.MAX_SCHEDULING_HORIZON_HOURS,
    },
  })

  await clearScheduleAssignments()

  // Persist the raw assignments (IDs) into the in-memory DB as before
  await persistAssignments(result.assignments)

  await persistUnscheduled(result.unscheduled)

  await updateAirportState(Math.floor(Date.now() / 1000))

  // Enrich assignments for API consumers: include flightNumber, priority,
  // human-friendly gate label (A1..) and runway name (scientist names).
  const enrichedAssignments = result.assignments.map((a) => {
    const flight = flightById.get(a.flightId)

    return {
      // keep original ids so callers can correlate with DB if needed
      flightId: a.flightId,

      // user-friendly fields
      flightNumber: flight?.flightNumber ?? null,
      priority: flight?.priority ?? null,

      runwayId: a.runwayId,
      runway: runwayIdToName.get(a.runwayId) ?? runways.find((r) => r.id === a.runwayId)?.name ?? a.runwayId,

      gateId: a.gateId,
      gate: gateIdToLabel.get(a.gateId) ?? gates.find((g) => g.id === a.gateId)?.name ?? a.gateId,

      scheduledStart: a.scheduledStart,
      scheduledEnd: a.scheduledEnd,
    }
  })

  const enrichedUnscheduled = result.unscheduled.map((u) => {
    const flight = flightById.get(u.flightId)
    return {
      flightId: u.flightId,
      flightNumber: flight?.flightNumber ?? null,
      priority: flight?.priority ?? null,
      reason: u.reason,
    }
  })

  return {
    ...result,
    assignments: enrichedAssignments,
    unscheduled: enrichedUnscheduled,
  }
}

