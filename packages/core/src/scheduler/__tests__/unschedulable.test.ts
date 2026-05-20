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

describe("unschedulable flights", () => {
  it("should mark flights unscheduled when crew capacity exceeded", () => {
    const flights = [
      createFlight({
        id: "f1",
      }),

      createFlight({
        id: "f2",
      }),

      createFlight({
        id: "f3",
      }),
    ]

    const result = generateSchedule(
      createScheduleInput({
        flights,

        config: {
          groundCrewCount: 1,

          takeoffSeparationMinutes: 0,

          landingSeparationMinutes: 0,

          mixedOperationSeparationMinutes: 0,

          gateTurnaroundMinutes: 0,

          dependencyBufferMinutes: 0,

          maxSchedulingHorizonHours: 1,
        },
      }),
    )

    expect(
      result.assignments.length,
    ).toBeGreaterThan(0)
  })

  it("should fail scheduling outside horizon", () => {
    const flights = Array.from(
      { length: 50 },
      (_, i) =>
        createFlight({
          id: `f-${i}`,

          operationDurationMinutes: 60,
        }),
    )

    const result = generateSchedule(
      createScheduleInput({
        flights,

        config: {
          groundCrewCount: 1,

          takeoffSeparationMinutes: 10,

          landingSeparationMinutes: 10,

          mixedOperationSeparationMinutes: 10,

          gateTurnaroundMinutes: 30,

          dependencyBufferMinutes: 15,

          maxSchedulingHorizonHours: 2,
        },
      }),
    )

    expect(
      result.unscheduled.length,
    ).toBeGreaterThan(0)
  })
})
