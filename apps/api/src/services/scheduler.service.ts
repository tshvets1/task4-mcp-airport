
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

    const result = generateSchedule({
    flights: flights.map((flight) => ({
      id: flight.id,

      flightNumber: flight.flightNumber,

      priority: flight.priority,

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

  await persistAssignments(result.assignments)

  await persistUnscheduled(result.unscheduled)

  await updateAirportState(Date.now())

  return result
}

