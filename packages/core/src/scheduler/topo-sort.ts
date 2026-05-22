import type { SchedulerFlight } from "@airport/shared"

interface TopoSortResult {
  orderedIds: string[]

  hasCycle: boolean
}

export function topoSortFlights(
  flights: SchedulerFlight[],
): TopoSortResult {
  const graph = new Map<string, string[]>()

  const inDegree = new Map<string, number>()

  for (const flight of flights) {
    graph.set(flight.id, [])

    inDegree.set(flight.id, 0)
  }

  for (const flight of flights) {
    for (const dependencyId of flight.dependencies) {
      // Only add edges for dependencies that exist in the current flight set.
      // If a dependency refers to a cancelled/absent flight, treat it as non-blocking.
      if (!graph.has(dependencyId)) {
        continue
      }

      graph.get(dependencyId)!.push(flight.id)

      inDegree.set(
        flight.id,
        (inDegree.get(flight.id) ?? 0) + 1,
      )
    }
  }

  const queue: string[] = []

  for (const [id, degree] of inDegree.entries()) {
    if (degree === 0) {
      queue.push(id)
    }
  }

  queue.sort()

  const orderedIds: string[] = []

  while (queue.length > 0) {
    const current = queue.shift()!

    orderedIds.push(current)

    const neighbors = graph.get(current) ?? []

    neighbors.sort()

    for (const neighbor of neighbors) {
      inDegree.set(
        neighbor,
        (inDegree.get(neighbor) ?? 0) - 1,
      )

      if (inDegree.get(neighbor) === 0) {
        queue.push(neighbor)

        queue.sort()
      }
    }
  }

  return {
    orderedIds,

    hasCycle:
      orderedIds.length !== flights.length,
  }
}