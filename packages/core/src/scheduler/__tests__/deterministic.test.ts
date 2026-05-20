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

describe("deterministic scheduling", () => {
  it("should produce identical scheduling decisions", () => {
    const flights = [
      createFlight({
        id: "f1",

        flightNumber: "SU100",

        priority: "HIGH",
      }),

      createFlight({
        id: "f2",

        flightNumber: "SU200",

        priority: "LOW",
      }),
    ]

    const input =
      createScheduleInput({
        flights,
      })

    const result1 =
      generateSchedule(input)

    const result2 =
      generateSchedule(input)

    expect(
      result1.assignments.map(
        (a) => ({
          flightId: a.flightId,

          runwayId: a.runwayId,

          gateId: a.gateId,
        }),
      ),
    ).toEqual(
      result2.assignments.map(
        (a) => ({
          flightId: a.flightId,

          runwayId: a.runwayId,

          gateId: a.gateId,
        }),
      ),
    )
  })

  it("should prioritize HIGH before LOW", () => {
    const low = createFlight({
      id: "low",

      priority: "LOW",

      flightNumber: "SU300",
    })

    const high = createFlight({
      id: "high",

      priority: "HIGH",

      flightNumber: "SU100",
    })

    const result = generateSchedule(
      createScheduleInput({
        flights: [low, high],
      }),
    )

    expect(
      result.assignments[0]?.flightId,
    ).toBe("high")
  })

  it("should produce identical timestamps for same input", () => {
    const flights = [
      createFlight({
        id: "f1",
      }),

      createFlight({
        id: "f2",
      }),
    ]

    const input =
      createScheduleInput({
        flights,

        scheduleStartTime:
          new Date(
            "2025-01-01T12:00:00Z",
          ),
      })

    const result1 =
      generateSchedule(input)

    const result2 =
      generateSchedule(input)

    expect(result1).toEqual(result2)
  })
})
