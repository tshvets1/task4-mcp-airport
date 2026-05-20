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

describe("dependencies", () => {
  it("should schedule dependent flight after dependency", () => {
    const first = createFlight({
      id: "f1",

      flightNumber: "SU100",
    })

    const second = createFlight({
      id: "f2",

      flightNumber: "SU200",

      dependencies: ["f1"],
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [first, second],
      }),
    )

    const firstAssignment =
      result.assignments.find(
        (a) => a.flightId === "f1",
      )

    const secondAssignment =
      result.assignments.find(
        (a) => a.flightId === "f2",
      )

    expect(firstAssignment).toBeDefined()

    expect(secondAssignment).toBeDefined()

    expect(
      secondAssignment!
        .scheduledStart.getTime(),
    ).toBeGreaterThan(
      firstAssignment!
        .scheduledEnd.getTime(),
    )
  })

  it("should detect circular dependencies", () => {
    const a = createFlight({
      id: "a",

      dependencies: ["b"],
    })

    const b = createFlight({
      id: "b",

      dependencies: ["a"],
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [a, b],
      }),
    )

    expect(
      result.assignments.length,
    ).toBe(0)

    expect(
      result.unscheduled.length,
    ).toBe(2)

    expect(
      result.unscheduled[0]?.reason,
    ).toContain("Circular")
  })
})
