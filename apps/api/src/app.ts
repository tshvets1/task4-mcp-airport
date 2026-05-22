import Fastify from "fastify"

import { airportRoutes } from "./routes/airport.routes"

import { flightsRoutes } from "./routes/flights.routes"

import { scheduleRoutes } from "./routes/schedule.routes"

export function buildApp() {
  const app = Fastify({
    logger: true,
  })

  // Tolerate requests that set `content-type: application/json` but send
  // an empty body. Fastify's default JSON parser throws a 400 for an
  // empty JSON body; add a custom parser that treats empty payloads as
  // an empty object so routes that don't expect a request body still work.
  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (request, payload: string, done) => {
      try {
        if (!payload || payload.length === 0) {
          done(null, {})
          return
        }

        done(null, JSON.parse(payload))
      } catch (err) {
        done(err as Error)
      }
    },
  )

  app.register(flightsRoutes)

  app.register(scheduleRoutes)

  app.register(airportRoutes)

  return app
}
