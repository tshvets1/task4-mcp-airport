import {
  SchedulerGate,
  SchedulerRunway,
} from "@airport/shared"

export function sortRunways(
  runways: SchedulerRunway[],
): SchedulerRunway[] {
  return [...runways].sort((a, b) => {
    if (
      a.lengthMeters !==
      b.lengthMeters
    ) {
      return (
        a.lengthMeters -
        b.lengthMeters
      )
    }

    return a.name.localeCompare(
      b.name,
    )
  })
}

export function sortGates(
  gates: SchedulerGate[],
): SchedulerGate[] {
  return [...gates].sort((a, b) =>
    a.name.localeCompare(b.name),
  )
}
