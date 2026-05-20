import {
  describe,
  expect,
  it,
} from "vitest"

import { analyzeBottlenecks } from "./bottlenecks"

import {
  createFlight,
} from "../scheduler/__tests__/fixtures"

describe("analyzeBottlenecks", () => {
  it("should find longest dependency chain", () => {
    const a = createFlight({
      id: "a",

      operationDurationMinutes: 10,
    })

    const b = createFlight({
      id: "b",

      operationDurationMinutes: 20,

      dependencies: ["a"],
    })

    const c = createFlight({
      id: "c",

      operationDurationMinutes: 30,

      dependencies: ["b"],
    })

    const result =
      analyzeBottlenecks([
        a,
        b,
        c,
      ])

    expect(result.chain).toEqual([
      "a",
      "b",
      "c",
    ])

    expect(
      result.totalDurationMinutes,
    ).toBe(60)
  })
})
