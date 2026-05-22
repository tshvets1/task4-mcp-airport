import {
  describe,
  expect,
  it,
} from "vitest"

import { generateSchedule } from "../schedule"

import {
  createFlight,
  createScheduleInput,
} from "./fixtures"

describe("generateSchedule", () => {
  it("should schedule a simple flight", () => {
    const flight = createFlight()

    const result = generateSchedule(
      createScheduleInput({
        flights: [flight],
      }),
    )

    expect(
      result.assignments.length,
    ).toBe(1)

    expect(
      result.unscheduled.length,
    ).toBe(0)

    expect(
      result.assignments[0]?.flightId,
    ).toBe(flight.id)
  })

  it("should ignore cancelled flights", () => {
    const flight = createFlight({
      status: "CANCELLED",
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [flight],
      }),
    )

    expect(
      result.assignments.length,
    ).toBe(0)

    expect(
      result.unscheduled.length,
    ).toBe(0)
  })
})
import { describe, expect, it } from "vitest"

import { generateSchedule } from "../schedule"

describe("scheduler", () => {
  it("should schedule flights deterministically", () => {
    const result = generateSchedule({
      flights: [
        {
          id: "1",

          flightNumber: "SU100",

          priority: "HIGH",

          operationType: "DEPARTURE",

          status: "QUEUED",

          requiredRunwayLength: 2000,

          operationDurationMinutes: 10,

          createdAt: new Date(
            "2025-01-01T10:00:00Z",
          ),

          dependencies: [],
        },
      ],

      runways: [
        {
          id: "r1",

          name: "RWY-1",

          lengthMeters: 4000,

          active: true,
        },
      ],

      gates: [
        {
          id: "g1",

          name: "G1",

          active: true,
        },
      ],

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
    })

    expect(
      result.assignments.length,
    ).toBe(1)

    expect(
      result.unscheduled.length,
    ).toBe(0)
  })
})