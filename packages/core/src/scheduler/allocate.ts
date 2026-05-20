import {
  SchedulerFlight,
} from "@airport/shared"

import {
  addMinutes,
  maxDate,
} from "../utils/time"

import {
  sortGates,
  sortRunways,
} from "../utils/resources"

import {
  CrewAllocation,
  GateAllocation,
  RunwayAllocation,
} from "./allocation-types"

import { isGateAvailable } from "./gate"

import { isRunwayAvailable } from "./runway"

import {
  FlightAssignment,
  ScheduleInput,
} from "./types"

export interface AllocationResult {
  assignments: FlightAssignment[]

  unscheduled: {
    flightId: string
    reason: string
  }[]
}

export function allocateFlights(
  orderedFlights: SchedulerFlight[],

  input: ScheduleInput,
): AllocationResult {
  const assignments: FlightAssignment[] =
    []

  const unscheduled: {
    flightId: string
    reason: string
  }[] = []

  const unscheduledMap = new Map<
    string,
    string
  >()

  const runwayAllocations: RunwayAllocation[] =
    []

  const gateAllocations: GateAllocation[] =
    []

  const crewAllocations: CrewAllocation[] =
    []

  const assignmentMap = new Map<
    string,
    FlightAssignment
  >()

  const sortedRunways =
    sortRunways(input.runways)

  const sortedGates =
    sortGates(input.gates)

  const scheduleStart =
    new Date(input.scheduleStartTime)

  scheduleStart.setSeconds(0)

  scheduleStart.setMilliseconds(0)

  const schedulingDeadline =
    addMinutes(
      scheduleStart,
      input.config
        .maxSchedulingHorizonHours * 60,
    )

  for (const flight of orderedFlights) {
    let dependencyFailed = false

    const dependencyEndTimes: Date[] =
      []

    for (const dependencyId of flight.dependencies) {
      if (
        unscheduledMap.has(
          dependencyId,
        )
      ) {
        const reason =
          unscheduledMap.get(
            dependencyId,
          ) ?? "Unknown dependency failure"

        unscheduled.push({
          flightId: flight.id,

          reason: `Dependency failed: ${dependencyId} (${reason})`,
        })

        unscheduledMap.set(
          flight.id,
          `Dependency failed: ${dependencyId}`,
        )

        dependencyFailed = true

        break
      }

      const dependencyAssignment =
        assignmentMap.get(dependencyId)

      if (!dependencyAssignment) {
        unscheduled.push({
          flightId: flight.id,

          reason: `Blocked by dependency: ${dependencyId}`,
        })

        unscheduledMap.set(
          flight.id,
          `Blocked by dependency: ${dependencyId}`,
        )

        dependencyFailed = true

        break
      }

      dependencyEndTimes.push(
        addMinutes(
          dependencyAssignment.scheduledEnd,
          input.config
            .dependencyBufferMinutes,
        ),
      )
    }

    if (dependencyFailed) {
      continue
    }

    let candidateStart =
      dependencyEndTimes.length > 0
        ? maxDate(dependencyEndTimes)
        : new Date(scheduleStart)

    let scheduled = false

    while (
      candidateStart <
      schedulingDeadline
    ) {
      const candidateEnd =
        addMinutes(
          candidateStart,
          flight.operationDurationMinutes,
        )

      for (const runway of sortedRunways) {
        const runwayAvailable =
          isRunwayAvailable(
            runway,
            flight,
            candidateStart,
            candidateEnd,
            runwayAllocations,
            input.config,
          )

        if (!runwayAvailable) {
          continue
        }

        for (const gate of sortedGates) {
          const gateAvailable =
            isGateAvailable(
              gate,
              candidateStart,
              candidateEnd,
              input.config
                .gateTurnaroundMinutes,
              gateAllocations,
            )

          if (!gateAvailable) {
            continue
          }

          const overlappingCrews =
            crewAllocations.filter(
              (c) =>
                c.start < candidateEnd &&
                c.end > candidateStart,
            ).length

          if (
            overlappingCrews >=
            input.config
              .groundCrewCount
          ) {
            continue
          }

          const assignment: FlightAssignment =
            {
              flightId: flight.id,

              runwayId: runway.id,

              gateId: gate.id,

              scheduledStart:
                new Date(
                  candidateStart,
                ),

              scheduledEnd:
                new Date(candidateEnd),
            }

          assignments.push(assignment)

          assignmentMap.set(
            flight.id,
            assignment,
          )

          runwayAllocations.push({
            flightId: flight.id,

            runwayId: runway.id,

            operationType:
              flight.operationType,

            start: new Date(
              candidateStart,
            ),

            end: new Date(
              candidateEnd,
            ),
          })

          gateAllocations.push({
            flightId: flight.id,

            gateId: gate.id,

            start: new Date(
              candidateStart,
            ),

            end: new Date(
              candidateEnd,
            ),
          })

          crewAllocations.push({
            flightId: flight.id,

            start: new Date(
              candidateStart,
            ),

            end: new Date(
              candidateEnd,
            ),
          })

          scheduled = true

          break
        }

        if (scheduled) {
          break
        }
      }

      if (scheduled) {
        break
      }

      candidateStart =
        addMinutes(candidateStart, 1)
    }

    if (!scheduled) {
      unscheduled.push({
        flightId: flight.id,

        reason:
          "No feasible scheduling slot found",
      })

      unscheduledMap.set(
        flight.id,
        "No feasible scheduling slot found",
      )
    }
  }

  return {
    assignments,

    unscheduled,
  }
}
