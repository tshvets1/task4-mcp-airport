import type { SchedulerGate } from "@airport/shared"

import { overlaps } from "../utils/time"

import { GateAllocation } from "./allocation-types"

export type GateAvailability =
  | { available: true }
  | { available: false; reason: string }

export function isGateAvailable(
  gate: SchedulerGate,

  start: Date,

  end: Date,

  turnaroundMinutes: number,

  allocations: GateAllocation[],
): GateAvailability {
  if (!gate.active) {
    return { available: false, reason: "Gate inactive" }
  }

  const gateAllocations = allocations.filter(
    (a) => a.gateId === gate.id,
  )

  for (const allocation of gateAllocations) {
    const bufferedEnd = new Date(
      allocation.end.getTime() +
        turnaroundMinutes * 60 * 1000,
    )

    if (
      overlaps(
        start,
        end,
        allocation.start,
        bufferedEnd,
      )
    ) {
      return {
        available: false,
        reason: `Time conflict with flight ${allocation.flightId} until ${bufferedEnd.toISOString()}`,
      }
    }
  }

  return { available: true }
}
