import { db } from "../lib/db"

import { FastifyInstance } from "fastify"

import { z } from "zod"

const createFlightSchema = z.object({
  flightNumber: z.string(),

  priority: z.enum([
    "HIGH",
    "MEDIUM",
    "LOW",
  ]),

  // Accept DB enum values directly: DEPARTURE/ARRIVAL
  operationType: z.enum([
    "DEPARTURE",
    "ARRIVAL",
  ]),

  requiredRunwayLength:
    z.number().int().positive(),

  operationDurationMinutes:
    z.number().int().positive(),

  dependencies: z
    .array(z.string())
    .default([]),
})

export async function flightsRoutes(
  app: FastifyInstance,
) {
  app.get(
    "/flights",
    async (_request, reply) => {
      const flights = await db.flight.findMany({ include: { dependencies: true } })

      const runways = db.runway && typeof db.runway.findMany === "function"
        ? await db.runway.findMany({ where: { active: true } })
        : []

      const gates = db.gate && typeof db.gate.findMany === "function"
        ? await db.gate.findMany({ where: { active: true } })
        : []

      // Build gate labels A1, A2 ... (stable alphabetical order)
      const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      const gateIdToLabel = new Map<string, string>()
      for (let i = 0; i < sortedGates.length; i++) {
        gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
      }

      const runwayIdToName = new Map<string, string>()
      for (const r of runways) {
        runwayIdToName.set(r.id, r.name ?? r.id)
      }

      const flightById = new Map(flights.map((f: any) => [f.id, f]))

      const enriched = flights.map((f: any) => ({
        ...f,
        assignedRunwayName: f.assignedRunwayId ? runwayIdToName.get(f.assignedRunwayId) ?? f.assignedRunwayId : null,
        assignedGateName: f.assignedGateId ? gateIdToLabel.get(f.assignedGateId) ?? f.assignedGateId : null,
        dependencies: (f.dependencies || []).map((d: any) => ({
          ...d,
          dependsOnFlightNumber: flightById.get(d.dependsOnFlightId)?.flightNumber ?? null,
        })),
      }))

      return reply.send({ success: true, flights: enriched })
    },
  )

  app.post(
    "/flights",
    async (request, reply) => {
      const body = createFlightSchema.parse(request.body)

      // Resolve dependency identifiers provided by callers. Accept either
      // a flight `id` (UUID) or a `flightNumber` and translate to the
      // DB `dependsOnFlightId` value. This prevents storing flightNumbers
      // in the dependency foreign key and avoids false circular-dependency
      // detections during topo-sort.
      let dependencyCreateData: any[] = []

      try {
        dependencyCreateData = await Promise.all(
          (body.dependencies || []).map(async (dep: string) => {
            // Try to find by id first
            let found: any = null

            if (db.flight && typeof db.flight.findUnique === "function") {
              try {
                found = await db.flight.findUnique({ where: { id: dep } })
              } catch (e) {
                // ignore DB errors here and fall through to findMany
              }
            }

            if (!found && db.flight && typeof db.flight.findMany === "function") {
              const byNumber = await db.flight.findMany({ where: { flightNumber: dep } })
              if (Array.isArray(byNumber) && byNumber.length === 1) {
                found = byNumber[0]
              } else if (Array.isArray(byNumber) && byNumber.length > 1) {
                throw new Error(
                  `Ambiguous dependency: multiple flights found for flightNumber ${dep}`,
                )
              }
            }

            if (!found) {
              throw new Error(`Dependency flight not found: ${dep}`)
            }

            return { dependsOnFlightId: found.id }
          }),
        )
      } catch (err) {
        return reply.status(400).send({ success: false, error: String(err) })
      }

      // Body uses DB enum values directly (DEPARTURE/ARRIVAL)
      const flight = await db.flight.create({
        data: {
          flightNumber: body.flightNumber,

          priority: body.priority,

          operationType: body.operationType,

          status: "QUEUED",

          requiredRunwayLength: body.requiredRunwayLength,

          operationDurationMinutes:
            body.operationDurationMinutes,

          dependencies: {
            create: dependencyCreateData,
          },
        },

        include: {
          dependencies: true,
        },
      })

      return reply.status(201).send({
        success: true,

        // Enrich response with human-friendly runway/gate names and dependency flightNumbers
        flight: await (async () => {
          const allRaw = await db.flight.findMany({ include: { dependencies: true } })

          if (!Array.isArray(allRaw)) {
            // If DB findMany isn't mocked, return the created flight as-is to remain compatible with tests
            return flight
          }

          const all = allRaw
          const runways = db.runway && typeof db.runway.findMany === "function" ? await db.runway.findMany({ where: { active: true } }) : []
          const gates = db.gate && typeof db.gate.findMany === "function" ? await db.gate.findMany({ where: { active: true } }) : []

          const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
          const gateIdToLabel = new Map<string, string>()
          for (let i = 0; i < sortedGates.length; i++) {
            gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
          }

          const runwayIdToName = new Map<string, string>()
          for (const r of runways) runwayIdToName.set(r.id, r.name ?? r.id)

          const flightMap = new Map(all.map((x: any) => [x.id, x]))

          return {
            ...flight,
            assignedRunwayName: flight.assignedRunwayId ? runwayIdToName.get(flight.assignedRunwayId) ?? flight.assignedRunwayId : null,
            assignedGateName: flight.assignedGateId ? gateIdToLabel.get(flight.assignedGateId) ?? flight.assignedGateId : null,
            dependencies: (flight.dependencies || []).map((d: any) => ({
              ...d,
              dependsOnFlightNumber: flightMap.get(d.dependsOnFlightId)?.flightNumber ?? null,
            })),
          }
        })(),
      })
    },
  )

  app.post(
    "/flights/:id/cancel",
    async (request, reply) => {
      const params = z
        .object({
          id: z.string(),
        })
        .parse(request.params)
      const identifier = params.id

      // Try to cancel by id first; if not found, try by flightNumber
      try {
        const flight = await db.flight.update({
          where: { id: identifier },
          data: { status: "CANCELLED" },
        })

        return reply.send({ success: true, flight })
      } catch (error) {
        // If record to update wasn't found by id, attempt to find by flightNumber
        if (error && typeof error === "object" && "code" in error && (error as any).code === "P2025") {
          try {
            const flights = await db.flight.findMany({ where: { flightNumber: identifier } })

            if (!flights || flights.length === 0) {
              return reply.status(404).send({ success: false, error: `Flight ${identifier} not found` })
            }

            const updatedFlights: any[] = []
            for (const f of flights) {
              const updated = await db.flight.update({ where: { id: f.id }, data: { status: "CANCELLED" } })
              updatedFlights.push(updated)
            }

            if (updatedFlights.length === 1) {
              return reply.send({ success: true, flight: updatedFlights[0] })
            }

            return reply.send({ success: true, flights: updatedFlights, count: updatedFlights.length })
          } catch (innerErr) {
            console.error(innerErr)
            return reply.status(500).send({ success: false, error: String(innerErr) })
          }
        }

        console.error(error)
        return reply.status(500).send({ success: false, error: String(error) })
      }
    },
  )
}
