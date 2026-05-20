import { FastifyInstance } from "fastify"

import {
  generateAirportSchedule,
} from "../services/scheduler.service"

export async function scheduleRoutes(
  app: FastifyInstance,
) {
  app.post(
    "/schedule/generate",
    async () => {
      const result =
        await generateAirportSchedule()

      return {
        success: true,

        metadata:
          result.metadata,

        assignments:
          result.assignments,

        unscheduled:
          result.unscheduled,
      }
    },
  )
}
