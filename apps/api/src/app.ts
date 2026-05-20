import Fastify from "fastify"

import { airportRoutes } from "./routes/airport.routes"

import { flightsRoutes } from "./routes/flights.routes"

import { scheduleRoutes } from "./routes/schedule.routes"

export function buildApp() {
  const app = Fastify({
    logger: true,
  })

  app.register(flightsRoutes)

  app.register(scheduleRoutes)

  app.register(airportRoutes)

  return app
}
