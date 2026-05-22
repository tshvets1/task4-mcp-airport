import type { OperationType } from "@airport/shared"

import { SchedulerConfig } from "./types"

export function getRequiredSeparation(
  a: OperationType,
  b: OperationType,
  config: SchedulerConfig,
): number {
  if (a === "DEPARTURE" && b === "DEPARTURE") {
    return config.takeoffSeparationMinutes
  }

  if (a === "ARRIVAL" && b === "ARRIVAL") {
    return config.landingSeparationMinutes
  }

  return config.mixedOperationSeparationMinutes
}