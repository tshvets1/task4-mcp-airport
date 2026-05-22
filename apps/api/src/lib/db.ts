import { randomUUID } from "node:crypto"

type Flight = {
  id: string

  flightNumber: string

  operationType: string
  priority: string
  status: string

  requiredRunwayLength?: number | null

  operationDurationMinutes: number

  scheduledStart?: Date | null
  scheduledEnd?: Date | null

  unscheduledReason?: string | null

  assignedRunwayId?: string | null
  assignedGateId?: string | null

  createdAt: Date
  updatedAt: Date
}

type FlightDependency = {
  id: string
  flightId: string
  dependsOnFlightId: string
}

type Runway = {
  id: string
  name: string
  lengthMeters: number
  active: boolean
}

type Gate = {
  id: string
  name: string
  active: boolean
}

type AirportState = {
  id: string
  lastScheduleGeneration?: Date | null
  currentScheduleVersion: number
  scheduleCompletionTime?: Date | null
  createdAt: Date
  updatedAt: Date
}

const store: {
  flights: Map<string, Flight>
  dependencies: Map<string, FlightDependency>
  runways: Map<string, Runway>
  gates: Map<string, Gate>
  airportState: Map<string, AirportState>
} = {
  flights: new Map(),
  dependencies: new Map(),
  runways: new Map(),
  gates: new Map(),
  airportState: new Map(),
}

// initialize default airport state
const _now = new Date()
if (!store.airportState.has("default")) {
  store.airportState.set("default", {
    id: "default",
    lastScheduleGeneration: null,
    currentScheduleVersion: 0,
    scheduleCompletionTime: null,
    createdAt: _now,
    updatedAt: _now,
  })
}

function matchWhere(obj: any, where: any) {
  if (!where) return true

  // support simple `field: { not: VALUE }` and `field: VALUE`
  for (const key of Object.keys(where)) {
    const cond = (where as any)[key]

    if (cond && typeof cond === "object" && "not" in cond) {
      if (obj[key] === cond.not) return false
      continue
    }

    if (obj[key] !== cond) return false
  }

  return true
}

export const db: any = {
  flight: {
    async findMany(args?: any) {
      let list = Array.from(store.flights.values())

      if (args?.where) {
        list = list.filter((f) => matchWhere(f, args.where))
      }

      if (args?.include?.dependencies) {
        return list.map((f) => ({
          ...f,
          dependencies: Array.from(store.dependencies.values()).filter(
            (d) => d.flightId === f.id,
          ),
        }))
      }

      return list.map((f) => ({ ...f }))
    },

    async create({ data, include }: any) {
      const now = new Date()

      const id = data.id ?? randomUUID()

      const flight: Flight = {
        id,
        flightNumber: data.flightNumber,
        operationType: data.operationType,
        priority: data.priority,
        status: data.status ?? "QUEUED",
        requiredRunwayLength:
          typeof data.requiredRunwayLength !== "undefined"
            ? data.requiredRunwayLength
            : null,
        operationDurationMinutes:
          data.operationDurationMinutes ?? 0,
        scheduledStart:
          typeof data.scheduledStart !== "undefined"
            ? data.scheduledStart
            : null,
        scheduledEnd:
          typeof data.scheduledEnd !== "undefined"
            ? data.scheduledEnd
            : null,
        unscheduledReason:
          typeof data.unscheduledReason !== "undefined"
            ? data.unscheduledReason
            : null,
        assignedRunwayId:
          typeof data.assignedRunwayId !== "undefined"
            ? data.assignedRunwayId
            : null,
        assignedGateId:
          typeof data.assignedGateId !== "undefined"
            ? data.assignedGateId
            : null,
        createdAt: now,
        updatedAt: now,
      }

      store.flights.set(flight.id, flight)

      // nested create for dependencies
      if (data?.dependencies?.create) {
        for (const dep of data.dependencies.create) {
          const depObj: FlightDependency = {
            id: randomUUID(),
            flightId: flight.id,
            dependsOnFlightId: dep.dependsOnFlightId,
          }

          store.dependencies.set(depObj.id, depObj)
        }
      }

      const result: any = { ...flight }

      if (include?.dependencies) {
        result.dependencies = Array.from(store.dependencies.values()).filter(
          (d) => d.flightId === flight.id,
        )
      }

      return result
    },

    async update({ where, data }: any) {
      const id = where?.id

      if (!id) throw new Error("update where.id is required")

      const existing = store.flights.get(id)

      if (!existing) {
        const e: any = new Error(`Flight not found: ${id}`)
        // Match Prisma's error code for "Record to update not found."
        e.code = "P2025"
        throw e
      }

      for (const [k, v] of Object.entries(data)) {
        ;(existing as any)[k] = v
      }

      existing.updatedAt = new Date()

      store.flights.set(id, existing)

      return { ...existing }
    },

    async updateMany({ where, data }: any) {
      let list = Array.from(store.flights.values())

      if (where) list = list.filter((f) => matchWhere(f, where))

      for (const f of list) {
        for (const [k, v] of Object.entries(data)) {
          ;(f as any)[k] = v
        }

        f.updatedAt = new Date()

        store.flights.set(f.id, f)
      }

      return { count: list.length }
    },

    async deleteMany({ where }: any = {}) {
      let list = Array.from(store.flights.values())

      if (where) list = list.filter((f) => matchWhere(f, where))

      for (const f of list) {
        store.flights.delete(f.id)

        // remove related dependencies
        for (const [id, d] of store.dependencies) {
          if (d.flightId === f.id || d.dependsOnFlightId === f.id) {
            store.dependencies.delete(id)
          }
        }
      }

      return { count: list.length }
    },
  },

  flightDependency: {
    async deleteMany({ where }: any = {}) {
      const list = Array.from(store.dependencies.values())

      if (!where) {
        for (const d of list) store.dependencies.delete(d.id)
        return { count: list.length }
      }

      // minimal where handling: delete all that match simple equality
      const toDelete = list.filter((d) => matchWhere(d, where))

      for (const d of toDelete) store.dependencies.delete(d.id)

      return { count: toDelete.length }
    },
  },

  runway: {
    async findMany({ where }: any = {}) {
      let list = Array.from(store.runways.values())

      if (where && typeof where.active !== "undefined") {
        list = list.filter((r) => r.active === where.active)
      }

      return list.map((r) => ({ ...r }))
    },

    async deleteMany({ where }: any = {}) {
      const list = Array.from(store.runways.values())

      for (const r of list) store.runways.delete(r.id)

      return { count: list.length }
    },

    async createMany({ data }: any) {
      for (const item of data) {
        store.runways.set(item.id, { ...item })
      }

      return { count: data.length }
    },
  },

  gate: {
    async findMany({ where }: any = {}) {
      let list = Array.from(store.gates.values())

      if (where && typeof where.active !== "undefined") {
        list = list.filter((g) => g.active === where.active)
      }

      return list.map((g) => ({ ...g }))
    },

    async deleteMany({ where }: any = {}) {
      const list = Array.from(store.gates.values())

      for (const g of list) store.gates.delete(g.id)

      return { count: list.length }
    },

    async createMany({ data }: any) {
      for (const item of data) store.gates.set(item.id, { ...item })

      return { count: data.length }
    },
  },

  airportState: {
    async findMany() {
      return Array.from(store.airportState.values()).map((s) => ({ ...s }))
    },

    async updateMany({ data }: any) {
      const list = Array.from(store.airportState.values())
      let count = 0

      for (const s of list) {
        for (const [k, v] of Object.entries(data)) {
          ;(s as any)[k] = v
        }

        s.updatedAt = new Date()
        store.airportState.set(s.id, s)
        count++
      }

      return { count }
    },
  },
}

export default db
