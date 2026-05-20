import {
  describe,
  expect,
  it,
} from "vitest"

import { generateSchedule } from "../schedule"

import {
  createFlight,
  createGate,
  createRunway,
  createScheduleInput,
} from "./fixtures"

describe("resource constraints", () => {
  it("should respect runway separation", () => {
    const flight1 = createFlight({
      id: "f1",
    })

    const flight2 = createFlight({
      id: "f2",
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [
          flight1,
          flight2,
        ],
      }),
    )

    const a1 =
      result.assignments[0]

    const a2 =
      result.assignments[1]

    expect(
      a2.scheduledStart.getTime(),
    ).toBeGreaterThan(
      a1.scheduledEnd.getTime(),
    )
  })

  it("should reject flights requiring longer runway", () => {
    const flight = createFlight({
      requiredRunwayLength: 5000,
    })

    const runway = createRunway({
      lengthMeters: 3000,
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [flight],

        runways: [runway],
      }),
    )

    expect(
      result.assignments.length,
    ).toBe(0)

    expect(
      result.unscheduled.length,
    ).toBe(1)

    expect(
      result.unscheduled[0]?.reason,
    ).toContain("No feasible")
  })

  it("should respect gate turnaround", () => {
    const gate = createGate()

    const f1 = createFlight({
      id: "f1",
    })

    const f2 = createFlight({
      id: "f2",
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [f1, f2],

        gates: [gate],
      }),
    )

    const first =
      result.assignments[0]

    const second =
      result.assignments[1]

    const diffMinutes =
      (second.scheduledStart.getTime() -
        first.scheduledEnd.getTime()) /
      1000 /
      60

    expect(diffMinutes).toBeGreaterThanOrEqual(
      25,
    )
  })
})
