import {
  SchedulerFlight,
} from "@airport/shared"

import { sortFlights } from "../utils/sorting"

import { allocateFlights } from "./allocate"

import { topoSortFlights } from "./topo-sort"

import {
  ScheduleInput,
  ScheduleResult,
} from "./types"

export function generateSchedule(
  input: ScheduleInput,
): ScheduleResult {
  const activeFlights =
    input.flights.filter(
      (f) => f.status !== "CANCELLED",
    )

  const sortedFlights =
    sortFlights(activeFlights)

  const topo =
    topoSortFlights(sortedFlights)

  if (topo.hasCycle) {
    return {
      assignments: [],

      unscheduled:
        activeFlights.map((f) => ({
          flightId: f.id,

          reason:
            "Circular dependency detected",
        })),

      metadata: {
        generatedAt: new Date(
          input.scheduleStartTime,
        ),

        totalFlights:
          activeFlights.length,

        scheduledFlights: 0,

        unscheduledFlights:
          activeFlights.length,
      },
    }
  }

  const flightMap = new Map(
    activeFlights.map((f) => [
      f.id,
      f,
    ]),
  )

  const orderedFlights =
    topo.orderedIds
      .map((id) =>
        flightMap.get(id),
      )
      .filter(Boolean) as SchedulerFlight[]

  const allocationResult =
    allocateFlights(
      orderedFlights,
      input,
    )

  return {
    assignments:
      allocationResult.assignments,

    unscheduled:
      allocationResult.unscheduled,

    metadata: {
      generatedAt: new Date(
        input.scheduleStartTime,
      ),

      totalFlights:
        activeFlights.length,

      scheduledFlights:
        allocationResult.assignments
          .length,

      unscheduledFlights:
        allocationResult.unscheduled
          .length,
    },
  }
}