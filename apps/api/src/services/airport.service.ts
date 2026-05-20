import { prisma } from "../lib/prisma"

import {
  resetAirportState,
} from "../repositories/airport.repository"

export async function getAirportStatus() {
  const flights =
    await prisma.flight.findMany()

  return {
    queued: flights.filter(
      (f) => f.status === "QUEUED",
    ).length,

    scheduled: flights.filter(
      (f) =>
        f.status === "SCHEDULED",
    ).length,

    unscheduled: flights.filter(
      (f) =>
        f.status ===
        "UNSCHEDULED",
    ).length,

    cancelled: flights.filter(
      (f) =>
        f.status === "CANCELLED",
    ).length,

    takeoffs: flights.filter(
      (f) =>
        f.operationType ===
        "TAKEOFF",
    ).length,

    landings: flights.filter(
      (f) =>
        f.operationType ===
        "LANDING",
    ).length,
  }
}

export async function resetAirport() {
  await prisma.flightDependency.deleteMany()

  await prisma.flight.deleteMany()

  await resetAirportState()
}
