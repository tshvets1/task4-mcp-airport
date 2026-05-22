import type {
  SchedulerFlight,
  SchedulerRunway,
} from "@airport/shared"

import { overlaps } from "../utils/time"

import { getRequiredSeparation } from "./separation"

import {
  RunwayAllocation,
} from "./allocation-types"

import { SchedulerConfig } from "./types"

export type RunwayAvailability =
  | { available: true }
  | { available: false; reason: string }

export function isRunwayAvailable(
  runway: SchedulerRunway,

  flight: SchedulerFlight,

  start: Date,

  end: Date,

  allocations: RunwayAllocation[],

  config: SchedulerConfig,
): RunwayAvailability {
  if (!runway.active) {
    return { available: false, reason: "Runway inactive" }
  }

  if (runway.lengthMeters < flight.requiredRunwayLength) {
    return {
      available: false,
      reason: `Runway too short: ${runway.lengthMeters}m < required ${flight.requiredRunwayLength}m`,
    }
  }

  const runwayAllocations = allocations.filter(
    (a) => a.runwayId === runway.id,
  )

  for (const allocation of runwayAllocations) {
    const separation = getRequiredSeparation(
      allocation.operationType,
      flight.operationType,
      config,
    )

    const separatedStart = new Date(
      allocation.start.getTime() - separation * 60 * 1000,
    )

    const separatedEnd = new Date(
      allocation.end.getTime() + separation * 60 * 1000,
    )

    if (overlaps(start, end, separatedStart, separatedEnd)) {
      return {
        available: false,
        reason: `Time conflict with flight ${allocation.flightId} (separation ${separation}m)`,
      }
    }
  }

  return { available: true }
}
