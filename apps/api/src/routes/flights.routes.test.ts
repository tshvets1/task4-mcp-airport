import { beforeEach, describe, expect, it } from 'vitest'
import Fastify from 'fastify'

import { flightsRoutes } from './flights.routes'
import db from '../lib/db'

beforeEach(async () => {
  await db.flight.deleteMany()
  await db.flightDependency.deleteMany()
})

describe('flights cancel endpoint', () => {
  it('cancels a flight by id', async () => {
    const id = 'test-guid-1'

    await db.flight.create({
      data: {
        id,
        flightNumber: 'FN-1',
        operationType: 'DEPARTURE',
        priority: 'LOW',
        operationDurationMinutes: 5,
        requiredRunwayLength: 100,
      },
    })

    const app = Fastify()
    await flightsRoutes(app)

    const res = await app.inject({ method: 'POST', url: `/flights/${encodeURIComponent(id)}/cancel` })
    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)
    expect(body.success).toBe(true)
    expect(body.flight).toBeDefined()
    expect(body.flight.id).toBe(id)
    expect(body.flight.status).toBe('CANCELLED')

    await app.close()
  })

  it('cancels a flight by flightNumber', async () => {
    const id = 'test-guid-2'
    const name = 'FN-NAME-1'

    await db.flight.create({
      data: {
        id,
        flightNumber: name,
        operationType: 'ARRIVAL',
        priority: 'HIGH',
        operationDurationMinutes: 10,
        requiredRunwayLength: 200,
      },
    })

    const app = Fastify()
    await flightsRoutes(app)

    const res = await app.inject({ method: 'POST', url: `/flights/${encodeURIComponent(name)}/cancel` })
    expect(res.statusCode).toBe(200)

    const body = JSON.parse(res.payload)
    expect(body.success).toBe(true)
    expect(body.flight).toBeDefined()
    expect(body.flight.flightNumber).toBe(name)
    expect(body.flight.status).toBe('CANCELLED')

    await app.close()
  })

  it('returns 404 for unknown id', async () => {
    const app = Fastify()
    await flightsRoutes(app)

    const res = await app.inject({ method: 'POST', url: `/flights/nonexistent-id-123/cancel` })
    expect(res.statusCode).toBe(404)

    const body = JSON.parse(res.payload)
    expect(body.success).toBe(false)

    await app.close()
  })

  it('returns 404 for unknown flightNumber', async () => {
    const app = Fastify()
    await flightsRoutes(app)

    const res = await app.inject({ method: 'POST', url: `/flights/UNKNOWN-NAME-456/cancel` })
    expect(res.statusCode).toBe(404)

    const body = JSON.parse(res.payload)
    expect(body.success).toBe(false)

    await app.close()
  })
})
