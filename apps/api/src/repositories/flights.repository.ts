import { prisma } from "../lib/prisma"

export async function getActiveFlights() {
  return prisma.flight.findMany({
    where: {
      status: {
        not: "CANCELLED",
      },
    },

    include: {
      dependencies: true,
    },
  })
}

export async function clearScheduleAssignments() {
  return prisma.flight.updateMany({
    data: {
      scheduledStart: null,

      scheduledEnd: null,

      assignedRunwayId: null,

      assignedGateId: null,

      unscheduledReason: null,

      status: "QUEUED",
    },

    where: {
      status: {
        not: "CANCELLED",
      },
    },
  })
}

export async function persistAssignments(
  assignments: {
    flightId: string

    runwayId: string

    gateId: string

    scheduledStart: Date

    scheduledEnd: Date
  }[],
) {
  for (const assignment of assignments) {
    await prisma.flight.update({
      where: {
        id: assignment.flightId,
      },

      data: {
        assignedRunwayId:
          assignment.runwayId,

        assignedGateId:
          assignment.gateId,

        scheduledStart:
          assignment.scheduledStart,

        scheduledEnd:
          assignment.scheduledEnd,

        status: "SCHEDULED",

        unscheduledReason: null,
      },
    })
  }
}

export async function persistUnscheduled(
  unscheduled: {
    flightId: string

    reason: string
  }[],
) {
  for (const item of unscheduled) {
    await prisma.flight.update({
      where: {
        id: item.flightId,
      },

      data: {
        status: "UNSCHEDULED",

        unscheduledReason:
          item.reason,
      },
    })
  }
}
