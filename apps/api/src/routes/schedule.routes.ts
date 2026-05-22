import { FastifyInstance } from "fastify"

import {
  generateAirportSchedule,
} from "../services/scheduler.service"

import db from "../lib/db"

import { analyzeBottlenecks } from "@airport/core"

import { getActiveFlights } from "../repositories/flights.repository"
import { getRunways, getGates } from "../repositories/airport.repository"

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

  app.get(
    "/schedule",
    async () => {
      const flights = await db.flight.findMany({ include: { dependencies: true } })

      const runways = await getRunways()
      const gates = await getGates()

      const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      const gateIdToLabel = new Map<string, string>()
      for (let i = 0; i < sortedGates.length; i++) {
        gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
      }

      const runwayIdToName = new Map<string, string>()
      for (const r of runways) runwayIdToName.set(r.id, r.name ?? r.id)

      const assignments = flights
        .filter((f: any) => f.status === "SCHEDULED")
        .map((f: any) => ({
          flightId: f.id,
          flightNumber: f.flightNumber,
          priority: f.priority,
          runwayId: f.assignedRunwayId,
          runway: f.assignedRunwayId ? runwayIdToName.get(f.assignedRunwayId) ?? f.assignedRunwayId : null,
          gateId: f.assignedGateId,
          gate: f.assignedGateId ? gateIdToLabel.get(f.assignedGateId) ?? f.assignedGateId : null,
          scheduledStart: f.scheduledStart,
          scheduledEnd: f.scheduledEnd,
        }))
        .sort((a: any, b: any) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime())

      const unscheduled = flights
        .filter((f: any) => f.status === "UNSCHEDULED")
        .map((f: any) => ({ flightId: f.id, flightNumber: f.flightNumber, reason: f.unscheduledReason }))

      return { success: true, assignments, unscheduled }
    },
  )

  app.post(
    "/analysis/bottlenecks",
    async () => {
      const flights = await getActiveFlights()

      // Only analyze flights that have been scheduled. This ensures the
      // bottleneck analysis identifies the longest active scheduled
      // dependency chain.
      const scheduledFlights = flights.filter((f: any) => f.status === "SCHEDULED")

      // Build input shape for analyzer
      const schedulerFlights = scheduledFlights.map((f: any) => ({
        id: f.id,
        flightNumber: f.flightNumber,
        priority: f.priority,
        operationType: f.operationType,
        status: f.status,
        requiredRunwayLength: f.requiredRunwayLength,
        operationDurationMinutes: f.operationDurationMinutes,
        createdAt: f.createdAt,
        scheduledStart: f.scheduledStart ?? null,
        scheduledEnd: f.scheduledEnd ?? null,
        dependencies: f.dependencies.map((d: any) => d.dependsOnFlightId),
      }))

      const result = analyzeBottlenecks(schedulerFlights)

      // Enrich chain with human-friendly fields (flightNumber, runway/gate names)
      const runways = await getRunways()
      const gates = await getGates()

      const gateIdToLabel = new Map<string, string>()
      const sortedGates = [...gates].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      for (let i = 0; i < sortedGates.length; i++) {
        gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)
      }

      const runwayIdToName = new Map<string, string>()
      for (const r of runways) {
        runwayIdToName.set(r.id, r.name ?? r.id)
      }

      const flightById = new Map(flights.map((f: any) => [f.id, f]))

      const chainDetails = result.chain.map((flightId: string) => {
        const f = flightById.get(flightId)

        return {
          flightId,
          flightNumber: f?.flightNumber ?? null,
          priority: f?.priority ?? null,
          operationType: f?.operationType ?? null,
          operationDurationMinutes: f?.operationDurationMinutes ?? null,
          scheduledStart: f?.scheduledStart ?? null,
          scheduledEnd: f?.scheduledEnd ?? null,
          assignedRunwayId: f?.assignedRunwayId ?? null,
          assignedRunwayName: f?.assignedRunwayId ? runwayIdToName.get(f.assignedRunwayId) ?? f.assignedRunwayId : null,
          assignedGateId: f?.assignedGateId ?? null,
          assignedGateName: f?.assignedGateId ? gateIdToLabel.get(f.assignedGateId) ?? f.assignedGateId : null,
        }
      })

      return { success: true, result: { ...result, chainDetails } }
    },
  )
}
