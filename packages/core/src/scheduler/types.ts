import {
  SchedulerFlight,
  SchedulerGate,
  SchedulerRunway,
} from "@airport/shared"

export interface SchedulerConfig {
  groundCrewCount: number

  takeoffSeparationMinutes: number

  landingSeparationMinutes: number

  mixedOperationSeparationMinutes: number

  gateTurnaroundMinutes: number

  dependencyBufferMinutes: number

  maxSchedulingHorizonHours: number
}

export interface ScheduleInput {
  flights: SchedulerFlight[]

  runways: SchedulerRunway[]

  gates: SchedulerGate[]

  config: SchedulerConfig

  scheduleStartTime: Date
}

export interface FlightAssignment {
  flightId: string

  runwayId: string

  gateId: string

  scheduledStart: Date

  scheduledEnd: Date
}

export interface UnscheduledFlight {
  flightId: string

  reason: string
}

export interface ScheduleMetadata {
  generatedAt: Date

  totalFlights: number

  scheduledFlights: number

  unscheduledFlights: number
}

export interface ScheduleResult {
  assignments: FlightAssignment[]

  unscheduled: UnscheduledFlight[]

  metadata: ScheduleMetadata
}