import { FastifyInstance } from "fastify"

import {
  getAirportStatus,
  getAirportDetailedStatus,
  resetAirport,
} from "../services/airport.service"

import { getRunways, getGates } from "../repositories/airport.repository"

import db from "../lib/db"

export async function airportRoutes(
  app: FastifyInstance,
) {
  app.get(
    "/airport/status",
    async () => {
      return getAirportStatus()
    },
  )

  app.get(
    "/airport/status/detailed",
    async () => {
      return getAirportDetailedStatus()
    },
  )

  app.post(
    "/airport/reset",
    async () => {
      await resetAirport()

      return {
        success: true,
      }
    },
  )

  app.get(
    "/runways",
    async () => {
      const runways = await getRunways()

      const scheduledFlights = await db.flight.findMany({ where: { status: "SCHEDULED" } })

      const gates = await getGates()

      const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      const gateIdToLabel = new Map<string, string>()
      for (let i = 0; i < sortedGates.length; i++) {
        gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
      }

      const usage = runways.map((r: any) => {
        const assigned = scheduledFlights.filter((f: any) => f.assignedRunwayId === r.id)

        return {
          id: r.id,
          name: r.name,
          lengthMeters: r.lengthMeters,
          active: r.active,
          assignedCount: assigned.length,
          assignedFlights: assigned.map((f: any) => ({
            flightId: f.id,
            flightNumber: f.flightNumber,
            scheduledStart: f.scheduledStart,
            scheduledEnd: f.scheduledEnd,
            assignedGateId: f.assignedGateId ?? null,
            assignedGateName: f.assignedGateId ? gateIdToLabel.get(f.assignedGateId) ?? f.assignedGateId : null,
          })),
        }
      })

      return { success: true, runways: usage }
    },
  )
}
