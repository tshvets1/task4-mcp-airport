import { db } from "../../api/src/lib/db"

import {
  getAirportStatus,
  getAirportDetailedStatus,
  resetAirport,
} from "../../api/src/services/airport.service"

import { getRunways, getGates } from "../../api/src/repositories/airport.repository"

import { generateAirportSchedule } from "../../api/src/services/scheduler.service"

import { getActiveFlights } from "../../api/src/repositories/flights.repository"

import { analyzeBottlenecks } from "../../../packages/core/src/analysis/bottlenecks"

function stripTrailingSlash(p: string) {
  if (!p) return p
  return p !== "/" && p.endsWith("/") ? p.slice(0, -1) : p
}

export async function callLocalApi(path: string, method: string = "GET", body?: any) {
  const clean = stripTrailingSlash((path || "").split("?")[0])
  const m = method.toUpperCase()

  // Airport status
  if (clean === "/airport/status" && m === "GET") {
    return getAirportStatus()
  }

  if (clean === "/airport/status/detailed" && m === "GET") {
    return getAirportDetailedStatus()
  }

  if (clean === "/airport/reset" && m === "POST") {
    await resetAirport()
    return { success: true }
  }

  // Runways
  if (clean === "/runways" && m === "GET") {
    const runways = await getRunways()
    const scheduledFlights = await db.flight.findMany({ where: { status: "SCHEDULED" } })
    const gates = await getGates()

    const sortedGates = [...gates].sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))
    const gateIdToLabel = new Map<string, string>()
    for (let i = 0; i < sortedGates.length; i++) gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)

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
        })),
      }
    })

    return { success: true, runways: usage }
  }

  // Flights list
  if (clean === "/flights" && m === "GET") {
    const flights = await db.flight.findMany({ include: { dependencies: true } })

    const runways = db.runway && typeof db.runway.findMany === "function" ? await db.runway.findMany({ where: { active: true } }) : []
    const gates = db.gate && typeof db.gate.findMany === "function" ? await db.gate.findMany({ where: { active: true } }) : []

    const sortedGates = [...gates].sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))
    const gateIdToLabel = new Map<string, string>()
    for (let i = 0; i < sortedGates.length; i++) gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)

    const runwayIdToName = new Map<string, string>()
    for (const r of runways) runwayIdToName.set(r.id, r.name ?? r.id)

    const flightById = new Map(flights.map((f: any) => [f.id, f]))

    const enriched = flights.map((f: any) => ({
      ...f,
      assignedRunwayName: f.assignedRunwayId ? runwayIdToName.get(f.assignedRunwayId) ?? f.assignedRunwayId : null,
      assignedGateName: f.assignedGateId ? gateIdToLabel.get(f.assignedGateId) ?? f.assignedGateId : null,
      dependencies: (f.dependencies || []).map((d: any) => ({ ...d, dependsOnFlightNumber: flightById.get(d.dependsOnFlightId)?.flightNumber ?? null })),
    }))

    return { success: true, flights: enriched }
  }

  // Create flight
  if (clean === "/flights" && m === "POST") {
    const bodyData = body || {}

    let dependencyCreateData: any[] = []

    try {
      dependencyCreateData = await Promise.all(
        (bodyData.dependencies || []).map(async (dep: string) => {
          let found: any = null

          if (db.flight && typeof db.flight.findUnique === "function") {
            try {
              found = await db.flight.findUnique({ where: { id: dep } })
            } catch (e) {
              // ignore
            }
          }

          if (!found && db.flight && typeof db.flight.findMany === "function") {
            const byNumber = await db.flight.findMany({ where: { flightNumber: dep } })
            if (Array.isArray(byNumber) && byNumber.length === 1) {
              found = byNumber[0]
            } else if (Array.isArray(byNumber) && byNumber.length > 1) {
              throw new Error(`Ambiguous dependency: multiple flights found for flightNumber ${dep}`)
            }
          }

          if (!found) {
            throw new Error(`Dependency flight not found: ${dep}`)
          }

          return { dependsOnFlightId: found.id }
        }),
      )
    } catch (err) {
      throw err
    }

    const flight = await db.flight.create({
      data: {
        flightNumber: bodyData.flightNumber,

        priority: bodyData.priority,

        operationType: bodyData.operationType,

        status: "QUEUED",

        requiredRunwayLength: bodyData.requiredRunwayLength,

        operationDurationMinutes: bodyData.operationDurationMinutes,

        dependencies: {
          create: dependencyCreateData,
        },
      },

      include: {
        dependencies: true,
      },
    })

    // Enrich response as routes do
    const allRaw = await db.flight.findMany({ include: { dependencies: true } })

    if (!Array.isArray(allRaw)) {
      return { success: true, flight }
    }

    const all = allRaw
    const runways = db.runway && typeof db.runway.findMany === "function" ? await db.runway.findMany({ where: { active: true } }) : []
    const gates = db.gate && typeof db.gate.findMany === "function" ? await db.gate.findMany({ where: { active: true } }) : []

    const sortedGates2 = [...gates].sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))
    const gateIdToLabel2 = new Map<string, string>()
    for (let i = 0; i < sortedGates2.length; i++) gateIdToLabel2.set(sortedGates2[i].id, `A${i + 1}`)

    const runwayIdToName2 = new Map<string, string>()
    for (const r of runways) runwayIdToName2.set(r.id, r.name ?? r.id)

    const flightMap = new Map(all.map((x: any) => [x.id, x]))

    return {
      success: true,
      flight: {
        ...flight,
        assignedRunwayName: flight.assignedRunwayId ? runwayIdToName2.get(flight.assignedRunwayId) ?? flight.assignedRunwayId : null,
        assignedGateName: flight.assignedGateId ? gateIdToLabel2.get(flight.assignedGateId) ?? flight.assignedGateId : null,
        dependencies: (flight.dependencies || []).map((d: any) => ({ ...d, dependsOnFlightNumber: flightMap.get(d.dependsOnFlightId)?.flightNumber ?? null })),
      },
    }
  }

  // Cancel flight
  {
    const mCancel = clean.match(/^\/flights\/(.+?)\/cancel$/)
    if (mCancel && m === "POST") {
      const identifier = decodeURIComponent(mCancel[1])

      try {
        const flight = await db.flight.update({ where: { id: identifier }, data: { status: "CANCELLED" } })

        return { success: true, flight }
      } catch (error: any) {
        if (error && typeof error === "object" && "code" in error && (error as any).code === "P2025") {
          try {
            const flights = await db.flight.findMany({ where: { flightNumber: identifier } })

            if (!flights || flights.length === 0) {
              return { success: false, error: `Flight ${identifier} not found` }
            }

            const updatedFlights: any[] = []
            for (const f of flights) {
              const updated = await db.flight.update({ where: { id: f.id }, data: { status: "CANCELLED" } })
              updatedFlights.push(updated)
            }

            if (updatedFlights.length === 1) {
              return { success: true, flight: updatedFlights[0] }
            }

            return { success: true, flights: updatedFlights, count: updatedFlights.length }
          } catch (innerErr) {
            throw innerErr
          }
        }

        throw error
      }
    }
  }

  // Schedule generation
  if (clean === "/schedule/generate" && m === "POST") {
    const result = await generateAirportSchedule()

    return {
      success: true,
      metadata: result.metadata,
      assignments: result.assignments,
      unscheduled: result.unscheduled,
    }
  }

  // Schedule GET
  if (clean === "/schedule" && m === "GET") {
    const flights = await db.flight.findMany({ include: { dependencies: true } })

    const runways = await getRunways()
    const gates = await getGates()

    const sortedGates = [...gates].sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))
    const gateIdToLabel = new Map<string, string>()
    for (let i = 0; i < sortedGates.length; i++) gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)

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
  }

  // Bottleneck analysis
  if (clean === "/analysis/bottlenecks" && m === "POST") {
    const flights = await getActiveFlights()

    // Only consider flights that are SCHEDULED for the bottleneck analysis
    const scheduledFlights = flights.filter((f: any) => f.status === "SCHEDULED")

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

    const runways = await getRunways()
    const gates = await getGates()

    const gateIdToLabel = new Map<string, string>()
    const sortedGates = [...gates].sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))
    for (let i = 0; i < sortedGates.length; i++) gateIdToLabel.set(sortedGates[i].id, `A${i + 1}`)

    const runwayIdToName = new Map<string, string>()
    for (const r of runways) runwayIdToName.set(r.id, r.name ?? r.id)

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
  }

  throw new Error(`Local API: unhandled path ${method} ${path}`)
}

export default callLocalApi
