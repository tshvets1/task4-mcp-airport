import { SchedulerFlight } from "@airport/shared"

import { BottleneckResult } from "./types"

export function analyzeBottlenecks(
  flights: SchedulerFlight[],
): BottleneckResult {
  // Only consider flights that have been scheduled. The bottleneck analysis
  // is intended to identify the longest active scheduled dependency chain.
  const scheduledFlights = flights.filter((f) => f.status === "SCHEDULED")

  const flightMap = new Map(
    scheduledFlights.map((f) => [f.id, f]),
  )

  let longestChain: string[] = []

  let longestDuration = 0

  function dfs(
    flightId: string,
  ): {
    chain: string[]

    duration: number
  } {
    const flight =
      flightMap.get(flightId)

    if (!flight) {
      return {
        chain: [],

        duration: 0,
      }
    }

    if (
      flight.dependencies.length === 0
    ) {
      return {
        chain: [flight.id],

        duration:
          flight.operationDurationMinutes,
      }
    }

    let bestChain: string[] = []

    let bestDuration = 0

    for (const dependencyId of flight.dependencies) {
      const result =
        dfs(dependencyId)

      if (
        result.duration >
        bestDuration
      ) {
        bestChain = result.chain

        bestDuration =
          result.duration
      }
    }

    return {
      chain: [
        ...bestChain,
        flight.id,
      ],

      duration:
        bestDuration +
        flight.operationDurationMinutes,
    }
  }

  for (const flight of scheduledFlights) {
    const result = dfs(flight.id)

    if (
      result.duration >
      longestDuration
    ) {
      longestDuration =
        result.duration

      longestChain =
        result.chain
    }
  }

  // Compute elapsed minutes based on scheduled timestamps if available
  let totalElapsedMinutes: number | undefined = undefined

  if (longestChain.length > 0) {
    const chainFlights = longestChain
      .map((id) => flightMap.get(id))
      .filter(Boolean) as SchedulerFlight[]

    const haveScheduledTimes = chainFlights.every(
      (f) => f.scheduledStart && f.scheduledEnd,
    )

    if (haveScheduledTimes) {
      const starts = chainFlights.map((f) => (f.scheduledStart as Date).getTime())
      const ends = chainFlights.map((f) => (f.scheduledEnd as Date).getTime())

      const minStart = Math.min(...starts)
      const maxEnd = Math.max(...ends)

      totalElapsedMinutes = Math.round((maxEnd - minStart) / 60000)
    }
  }

  return {
    chain: longestChain,

    totalDurationMinutes:
      longestDuration,

    ...(typeof totalElapsedMinutes !== "undefined"
      ? { totalElapsedMinutes }
      : {}),
  }
}
