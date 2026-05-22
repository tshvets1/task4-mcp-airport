import {
  SchedulerFlight,
  SchedulerGate,
  SchedulerRunway,
} from "@airport/shared"

import { ScheduleInput } from "../types"

export function createFlight(
  overrides: Partial<SchedulerFlight> = {},
): SchedulerFlight {
  return {
    id: crypto.randomUUID(),

    flightNumber: "SU100",

    priority: "MEDIUM",

    operationType: "DEPARTURE",

    status: "QUEUED",

    requiredRunwayLength: 2000,

    operationDurationMinutes: 10,

    createdAt: new Date(
      "2025-01-01T10:00:00Z",
    ),

    dependencies: [],

    ...overrides,
  }
}

export function createRunway(
  overrides: Partial<SchedulerRunway> = {},
): SchedulerRunway {
  return {
    id: crypto.randomUUID(),

    name: "RWY-1",

    lengthMeters: 4000,

    active: true,

    ...overrides,
  }
}

export function createGate(
  overrides: Partial<SchedulerGate> = {},
): SchedulerGate {
  return {
    id: crypto.randomUUID(),

    name: "G1",

    active: true,

    ...overrides,
  }
}

export function createScheduleInput(
  overrides: Partial<ScheduleInput> = {},
): ScheduleInput {
  return {
    flights: [],

    runways: [createRunway()],

    gates: [createGate()],

    scheduleStartTime: new Date(
      "2025-01-01T12:00:00Z",
    ),

    config: {
      groundCrewCount: 2,

      takeoffSeparationMinutes: 5,

      landingSeparationMinutes: 4,

      mixedOperationSeparationMinutes: 6,

      gateTurnaroundMinutes: 25,

      dependencyBufferMinutes: 15,

      maxSchedulingHorizonHours: 12,
    },

    ...overrides,
  }
}
