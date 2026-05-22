import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from "vitest"

// Mocks for the API's in-memory datastore
const create = vi.fn()
const update = vi.fn()
const findMany = vi.fn()
const flightDeleteMany = vi.fn()
const flightDependencyDeleteMany = vi.fn()

vi.mock(
  "../../../../apps/api/src/lib/db",
  () => ({
    db: {
      flight: {
        create,
        update,
        findMany,
        deleteMany: flightDeleteMany,
      },

      flightDependency: {
        deleteMany: flightDependencyDeleteMany,
      },
    },
  }),
)

// Mock scheduler service used by /schedule/generate
const generateAirportSchedule = vi.fn()

vi.mock(
  "../../../../apps/api/src/services/scheduler.service",
  () => ({
    generateAirportSchedule,
  }),
)

// Mock airport repository (reset function) to avoid touching real DB
const resetAirportState = vi.fn()

vi.mock(
  "../../../../apps/api/src/repositories/airport.repository",
  () => ({ resetAirportState }),
)

beforeEach(() => {
  vi.resetAllMocks()
})

describe("API integration tests (mocked DB)", () => {
  it("POST /flights creates a flight", async () => {
    const created = {
      id: "f1",
      flightNumber: "SU100",
      status: "QUEUED",
      dependencies: [
        { id: "d1", dependsOnFlightId: "x" },
      ],
    }

    create.mockResolvedValue(created)

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({
      method: "POST",
      url: "/flights",
      payload: {
        flightNumber: "SU100",
        priority: "HIGH",
        operationType: "DEPARTURE",
        requiredRunwayLength: 2000,
        operationDurationMinutes: 10,
        dependencies: ["x"],
      },
    })

    expect(res.statusCode).toBe(201)

    const body = JSON.parse(res.payload)

    expect(body.success).toBe(true)

    expect(body.flight).toEqual(created)

    await app.close()
  })

  it("POST /flights returns 500 on DB error", async () => {
    create.mockRejectedValue(new Error("db fail"))

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({
      method: "POST",
      url: "/flights",
      payload: {
        flightNumber: "SU100",
        priority: "HIGH",
        operationType: "DEPARTURE",
        requiredRunwayLength: 2000,
        operationDurationMinutes: 10,
        dependencies: [],
      },
    })

    expect(res.statusCode).toBeGreaterThanOrEqual(500)

    await app.close()
  })

  it("POST /flights/:id/cancel updates status", async () => {
    const updated = { id: "f1", status: "CANCELLED" }

    update.mockResolvedValue(updated)

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({
      method: "POST",
      url: "/flights/f1/cancel",
    })

    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)

    expect(body.success).toBe(true)

    expect(body.flight).toEqual(updated)

    await app.close()
  })

  it("POST /schedule/generate returns scheduler result", async () => {
    const scheduleResult = {
      metadata: { version: 1 },
      assignments: [
        { flightId: "f1", runwayId: "r1", gateId: "g1" },
      ],
      unscheduled: [],
    }

    generateAirportSchedule.mockResolvedValue(scheduleResult)

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({
      method: "POST",
      url: "/schedule/generate",
    })

    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)

    expect(body.success).toBe(true)

    expect(body.metadata).toEqual(scheduleResult.metadata)

    expect(body.assignments).toEqual(scheduleResult.assignments)

    await app.close()
  })

  it("POST /schedule/generate returns 500 when scheduler fails", async () => {
    generateAirportSchedule.mockRejectedValue(new Error("scheduler fail"))

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({
      method: "POST",
      url: "/schedule/generate",
    })

    expect(res.statusCode).toBeGreaterThanOrEqual(500)

    await app.close()
  })

  it("GET /airport/status returns counts", async () => {
    // Return DB enum values (DEPARTURE/ARRIVAL)
    findMany.mockResolvedValue([
      { status: "QUEUED", operationType: "DEPARTURE" },
      { status: "SCHEDULED", operationType: "ARRIVAL" },
      { status: "UNSCHEDULED", operationType: "DEPARTURE" },
      { status: "CANCELLED", operationType: "ARRIVAL" },
    ])

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({ method: "GET", url: "/airport/status" })

    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)

    expect(body).toEqual({
      queued: 1,
      scheduled: 1,
      unscheduled: 1,
      cancelled: 1,
      takeoffs: 2,
      landings: 2,
    })

    await app.close()
  })

  it("POST /airport/reset deletes flights and resets state", async () => {
    flightDependencyDeleteMany.mockResolvedValue(null)

    flightDeleteMany.mockResolvedValue(null)

    resetAirportState.mockResolvedValue(null)

    const { buildApp } = await import(
      "../../../../apps/api/src/app",
    )

    const app = buildApp()

    const res = await app.inject({ method: "POST", url: "/airport/reset" })

    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)

    expect(body.success).toBe(true)

    expect(flightDependencyDeleteMany).toHaveBeenCalled()

    expect(flightDeleteMany).toHaveBeenCalled()

    expect(resetAirportState).toHaveBeenCalled()

    await app.close()
  })
})
