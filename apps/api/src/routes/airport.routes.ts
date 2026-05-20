import { FastifyInstance } from "fastify"

import {
  getAirportStatus,
  resetAirport,
} from "../services/airport.service"

export async function airportRoutes(
  app: FastifyInstance,
) {
  app.get(
    "/airport/status",
    async () => {
      return getAirportStatus()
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
}
