import type { SchedulerFlight } from "@airport/shared"

const priorityWeight = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
}

export function sortFlights(
  flights: SchedulerFlight[],
): SchedulerFlight[] {
  return [...flights].sort((a, b) => {
    const priorityDiff =
      priorityWeight[b.priority] -
      priorityWeight[a.priority]

    if (priorityDiff !== 0) {
      return priorityDiff
    }

    const createdAtDiff =
      a.createdAt.getTime() -
      b.createdAt.getTime()

    if (createdAtDiff !== 0) {
      return createdAtDiff
    }

    return a.flightNumber.localeCompare(
      b.flightNumber,
    )
  })
}