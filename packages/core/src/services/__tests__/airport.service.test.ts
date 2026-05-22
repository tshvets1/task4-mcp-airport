import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
} from "vitest"

const findMany = vi.fn()
const flightDeleteMany = vi.fn()
const flightDependencyDeleteMany = vi.fn()

vi.mock("../../../../../apps/api/src/lib/db", () => ({
  db: {
    flight: {
      findMany,
      deleteMany: flightDeleteMany,
    },

    flightDependency: {
      deleteMany: flightDependencyDeleteMany,
    },
  },
}))

const resetAirportState = vi.fn()

vi.mock(
  "../../../../../apps/api/src/repositories/airport.repository",
  () => ({
    resetAirportState,
  }),
)

describe("airport.service", () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it("getAirportStatus counts flights correctly", async () => {
    // DB returns DEPARTURE/ARRIVAL
    findMany.mockResolvedValue([
      { status: "QUEUED", operationType: "DEPARTURE" },

      { status: "SCHEDULED", operationType: "ARRIVAL" },

      { status: "UNSCHEDULED", operationType: "DEPARTURE" },

      { status: "CANCELLED", operationType: "ARRIVAL" },
    ])

    const { getAirportStatus } = await import(
      "../../../../../apps/api/src/services/airport.service",
    )

    const status = await getAirportStatus()

    expect(status).toEqual({
      queued: 1,

      scheduled: 1,

      unscheduled: 1,

      cancelled: 1,

      takeoffs: 2,

      landings: 2,
    })
  })

  it("resetAirport deletes dependencies, flights and resets state", async () => {
    flightDependencyDeleteMany.mockResolvedValue(null)

    flightDeleteMany.mockResolvedValue(null)

    const { resetAirport } = await import(
      "../../../../../apps/api/src/services/airport.service",
    )

    await resetAirport()

    expect(flightDependencyDeleteMany).toHaveBeenCalled()

    expect(flightDeleteMany).toHaveBeenCalled()

    expect(resetAirportState).toHaveBeenCalled()
  })

  it("getAirportStatus returns zeros when no flights", async () => {
    findMany.mockResolvedValue([])

    const { getAirportStatus } = await import(
      "../../../../../apps/api/src/services/airport.service",
    )

    const status = await getAirportStatus()

    expect(status).toEqual({
      queued: 0,

      scheduled: 0,

      unscheduled: 0,

      cancelled: 0,

      takeoffs: 0,

      landings: 0,
    })
  })

  it("resetAirport propagates errors from DB and does not call reset", async () => {
    flightDependencyDeleteMany.mockRejectedValue(new Error("db fail"))

    const { resetAirport } = await import(
      "../../../../../apps/api/src/services/airport.service",
    )

    await expect(resetAirport()).rejects.toThrow("db fail")

    expect(resetAirportState).not.toHaveBeenCalled()
  })
})
