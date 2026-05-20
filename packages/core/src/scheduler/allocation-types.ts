import type { OperationType } from "@airport/shared"

export interface RunwayAllocation {
  flightId: string

  runwayId: string

  operationType: OperationType

  start: Date

  end: Date
}

export interface GateAllocation {
  flightId: string

  gateId: string

  start: Date

  end: Date
}

export interface CrewAllocation {
  flightId: string

  start: Date

  end: Date
}
