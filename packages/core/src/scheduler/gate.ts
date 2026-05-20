import type { SchedulerGate } from "@airport/shared"

import { overlaps } from "../utils/time"

import { GateAllocation } from "./allocation-types"

export function isGateAvailable(
  gate: SchedulerGate,

  start: Date,

  end: Date,

  turnaroundMinutes: number,

  allocations: GateAllocation[],
): boolean {
  if (!gate.active) {
    return false
  }

  const gateAllocations =
    allocations.filter(
      (a) => a.gateId === gate.id,
    )

  for (const allocation of gateAllocations) {
    const bufferedEnd =
      new Date(
        allocation.end.getTime() +
          turnaroundMinutes *
            60 *
            1000,
      )

    if (
      overlaps(
        start,
        end,
        allocation.start,
        bufferedEnd,
      )
    ) {
      return false
    }
  }

  return true
}
