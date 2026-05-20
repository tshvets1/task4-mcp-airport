import type { OperationType } from "@airport/shared"

import { SchedulerConfig } from "./types"

export function getRequiredSeparation(
  a: OperationType,
  b: OperationType,
  config: SchedulerConfig,
): number {
  if (
    a === "TAKEOFF" &&
    b === "TAKEOFF"
  ) {
    return config.takeoffSeparationMinutes
  }

  if (
    a === "LANDING" &&
    b === "LANDING"
  ) {
    return config.landingSeparationMinutes
  }

  return config.mixedOperationSeparationMinutes
}