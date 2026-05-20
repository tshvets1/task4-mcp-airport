export type FlightPriority =
  | "HIGH"
  | "MEDIUM"
  | "LOW"

export type OperationType =
  | "TAKEOFF"
  | "LANDING"

export type FlightStatus =
  | "QUEUED"
  | "SCHEDULED"
  | "UNSCHEDULED"
  | "CANCELLED"

export interface SchedulerFlight {
  id: string

  flightNumber: string

  priority: FlightPriority

  operationType: OperationType

  status: FlightStatus

  requiredRunwayLength: number

  operationDurationMinutes: number

  createdAt: Date

  dependencies: string[]
}

export interface SchedulerRunway {
  id: string

  name: string

  lengthMeters: number

  active: boolean
}

export interface SchedulerGate {
  id: string

  name: string

  active: boolean
}