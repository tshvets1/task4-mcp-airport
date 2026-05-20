import { overlaps } from "../utils/time"

import { CrewAllocation } from "./allocation-types"

export function hasCrewCapacity(
  start: Date,

  end: Date,

  maxCrews: number,

  allocations: CrewAllocation[],
): boolean {
  let concurrent = 0

  for (const allocation of allocations) {
    if (
      overlaps(
        start,
        end,
        allocation.start,
        allocation.end,
      )
    ) {
      concurrent++
    }
  }

  return concurrent < maxCrews
}
