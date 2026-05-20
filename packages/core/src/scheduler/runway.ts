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

export function isRunwayAvailable(
  runway: SchedulerRunway,

  flight: SchedulerFlight,

  start: Date,

  end: Date,

  allocations: RunwayAllocation[],

  config: SchedulerConfig,
): boolean {
  if (!runway.active) {
    return false
  }

  if (
    runway.lengthMeters <
    flight.requiredRunwayLength
  ) {
    return false
  }

  const runwayAllocations =
    allocations.filter(
      (a) => a.runwayId === runway.id,
    )

  for (const allocation of runwayAllocations) {
    const separation =
      getRequiredSeparation(
        allocation.operationType,
        flight.operationType,
        config,
      )

    const separatedStart =
      new Date(
        allocation.start.getTime() -
          separation * 60 * 1000,
      )

    const separatedEnd =
      new Date(
        allocation.end.getTime() +
          separation * 60 * 1000,
      )

    if (
      overlaps(
        start,
        end,
        separatedStart,
        separatedEnd,
      )
    ) {
      return false
    }
  }

  return true
}
