import { prisma } from "../lib/prisma"

import { FastifyInstance } from "fastify"

import { z } from "zod"

const createFlightSchema = z.object({
  flightNumber: z.string(),

  priority: z.enum([
    "HIGH",
    "MEDIUM",
    "LOW",
  ]),

  operationType: z.enum([
    "TAKEOFF",
    "LANDING",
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
  app.post(
    "/flights",
    async (request, reply) => {
      const body =
        createFlightSchema.parse(
          request.body,
        )

      const flight =
        await prisma.flight.create({
          data: {
            flightNumber:
              body.flightNumber,

            priority: body.priority,

            operationType:
              body.operationType,

            status: "QUEUED",

            requiredRunwayLength:
              body.requiredRunwayLength,

            operationDurationMinutes:
              body.operationDurationMinutes,

            dependencies: {
              create:
                body.dependencies.map(
                  (
                    dependencyId,
                  ) => ({
                    dependsOnFlightId:
                      dependencyId,
                  }),
                ),
            },
          },

          include: {
            dependencies: true,
          },
        })

      return reply.status(201).send({
        success: true,

        flight,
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

      const flight =
        await prisma.flight.update({
          where: {
            id: params.id,
          },

          data: {
            status: "CANCELLED",
          },
        })

      return {
        success: true,

        flight,
      }
    },
  )
}
