import { SchedulerFlight } from "@airport/shared"

import { BottleneckResult } from "./types"

export function analyzeBottlenecks(
  flights: SchedulerFlight[],
): BottleneckResult {
  const flightMap = new Map(
    flights.map((f) => [f.id, f]),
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

  for (const flight of flights) {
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

  return {
    chain: longestChain,

    totalDurationMinutes:
      longestDuration,
  }
}
