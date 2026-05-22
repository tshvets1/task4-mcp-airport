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

    // Quick static checks
    const suitableRunways = sortedRunways.filter(
      (r) => r.active && r.lengthMeters >= flight.requiredRunwayLength,
    )

    if (suitableRunways.length === 0) {
      const reason = `No feasible runways: no runways meet required runway length of ${flight.requiredRunwayLength}m`

      unscheduled.push({
        flightId: flight.id,
        reason,
      })

      unscheduledMap.set(flight.id, reason)

      continue
    }

    const activeGates = sortedGates.filter((g) => g.active)

    if (activeGates.length === 0) {
      const reason = `No active gates available`

      unscheduled.push({
        flightId: flight.id,
        reason,
      })

      unscheduledMap.set(flight.id, reason)

      continue
    }

    if (input.config.groundCrewCount <= 0) {
      const reason = `No ground crew available (groundCrewCount=${input.config.groundCrewCount})`

      unscheduled.push({
        flightId: flight.id,
        reason,
      })

      unscheduledMap.set(flight.id, reason)

      continue
    }

    const runwayReasons = new Set<string>()

    const gateReasons = new Set<string>()

    let foundAnyRunwayAvailable = false

    let foundAnyGateAvailable = false

    let foundAnyCrewAvailable = false

    while (
      candidateStart <
      schedulingDeadline
    ) {
      const candidateEnd =
        addMinutes(
          candidateStart,
          flight.operationDurationMinutes,
        )

      const overlappingCrews =
        crewAllocations.filter(
          (c) =>
            c.start < candidateEnd &&
            c.end > candidateStart,
        ).length

      const crewAvailable =
        overlappingCrews <
        input.config.groundCrewCount

      if (crewAvailable) {
        foundAnyCrewAvailable = true
      }

      // Check gates once per minute (independent of runway)
      const gateAvailabilityResults = sortedGates.map((g) =>
        isGateAvailable(
          g,
          candidateStart,
          candidateEnd,
          input.config.gateTurnaroundMinutes,
          gateAllocations,
        ),
      )

      if (gateAvailabilityResults.some((r) => r.available)) {
        foundAnyGateAvailable = true
      } else {
        for (const r of gateAvailabilityResults) {
          if (!r.available && r.reason) {
            gateReasons.add(r.reason)
          }
        }
      }

      for (const runway of sortedRunways) {
        const runwayAvailability =
          isRunwayAvailable(
            runway,
            flight,
            candidateStart,
            candidateEnd,
            runwayAllocations,
            input.config,
          )

        if (!runwayAvailability.available) {
          if (runwayAvailability.reason) {
            runwayReasons.add(runwayAvailability.reason)
          }

          continue
        }

        foundAnyRunwayAvailable = true

        // find a gate that is available
        let selectedGate: typeof sortedGates[number] | null = null

        for (let i = 0; i < sortedGates.length; i++) {
          const g = sortedGates[i]
          const gAvail = gateAvailabilityResults[i]

          if (gAvail.available) {
            selectedGate = g
            break
          }
        }

        if (!selectedGate) {
          // no gate at this minute
          continue
        }

        if (!crewAvailable) {
          // crew unavailable at this minute
          continue
        }

        const assignment: FlightAssignment = {
          flightId: flight.id,

          runwayId: runway.id,

          gateId: selectedGate.id,

          scheduledStart: new Date(candidateStart),

          scheduledEnd: new Date(candidateEnd),
        }

        assignments.push(assignment)

        assignmentMap.set(flight.id, assignment)

        runwayAllocations.push({
          flightId: flight.id,

          runwayId: runway.id,

          operationType: flight.operationType,

          start: new Date(candidateStart),

          end: new Date(candidateEnd),
        })

        gateAllocations.push({
          flightId: flight.id,

          gateId: selectedGate.id,

          start: new Date(candidateStart),

          end: new Date(candidateEnd),
        })

        crewAllocations.push({
          flightId: flight.id,

          start: new Date(candidateStart),

          end: new Date(candidateEnd),
        })

        scheduled = true

        break
      }

      if (scheduled) {
        break
      }

      candidateStart = addMinutes(candidateStart, 1)
    }

    if (!scheduled) {
      // Build a more specific reason
      const reasons: string[] = []

      if (!foundAnyRunwayAvailable) {
        reasons.push(
          "No runway available during scheduling horizon (time conflicts or inactive)",
        )
      }

      if (!foundAnyGateAvailable) {
        reasons.push(
          "No gate available during scheduling horizon (turnaround/time conflicts)",
        )
      }

      if (!foundAnyCrewAvailable) {
        reasons.push(
          `Insufficient ground crew availability (groundCrewCount=${input.config.groundCrewCount})`,
        )
      }

      let reason = reasons.length
        ? reasons.join("; ")
        : "No time slot found where runway, gate, and crew are simultaneously available within scheduling horizon"

      // append samples of detailed reasons
      const details: string[] = []

      if (runwayReasons.size > 0) {
        details.push(
          `Runway details: ${Array.from(runwayReasons).slice(0, 3).join("; ")}`,
        )
      }

      if (gateReasons.size > 0) {
        details.push(
          `Gate details: ${Array.from(gateReasons).slice(0, 3).join("; ")}`,
        )
      }

      if (details.length) {
        reason += ` (${details.join(" | ")})`
      }

      unscheduled.push({
        flightId: flight.id,

        reason,
      })

      unscheduledMap.set(flight.id, reason)
    }
  }

  return {
    assignments,

    unscheduled,
  }
}
