import { randomUUID } from "node:crypto"

import { db } from "./db"

import { env, parsedRunwayLengths } from "@airport/shared"

export async function ensureResources() {
  try {
    const runwayCount = Number(env.RUNWAY_COUNT)

    const gateCount = Number(env.GATE_COUNT)

    if (!Number.isInteger(runwayCount) || runwayCount < 0) {
      throw new Error(
        `Invalid RUNWAY_COUNT in config: ${env.RUNWAY_COUNT}`,
      )
    }

    if (!Number.isInteger(gateCount) || gateCount < 0) {
      throw new Error(
        `Invalid GATE_COUNT in config: ${env.GATE_COUNT}`,
      )
    }

    const runwayLengths = parsedRunwayLengths

    // Build new data arrays
    const runwayData = Array.from({ length: runwayCount }).map(
      (_, i) => ({
        id: randomUUID(),
        name: `RWY-${i + 1}`,
        lengthMeters:
          runwayLengths[i] ??
          runwayLengths[runwayLengths.length - 1] ??
          3000,
        active: true,
      }),
    )

    const gateData = Array.from({ length: gateCount }).map(
      (_, i) => ({
        id: randomUUID(),
        name: `G${i + 1}`,
        active: true,
      }),
    )

    // Replace existing resources (no transaction needed for in-memory store)
    await db.runway.deleteMany({})

    if (runwayData.length > 0) {
      await db.runway.createMany({ data: runwayData })
    }

    await db.gate.deleteMany({})

    if (gateData.length > 0) {
      await db.gate.createMany({ data: gateData })
    }

    console.log(
      `Replaced resources: ${runwayCount} runways, ${gateCount} gates`,
    )
  } catch (error) {
    console.error("Error ensuring resources:", error)

    throw error
  }
}
