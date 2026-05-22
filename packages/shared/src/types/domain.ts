export type FlightPriority =
  | "HIGH"
  | "MEDIUM"
  | "LOW"

export type OperationType =
  // DB-backed enum values
  | "DEPARTURE"
  | "ARRIVAL"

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

  // May be null in DB when not specified
  requiredRunwayLength: number | null

  operationDurationMinutes: number

  createdAt: Date

  dependencies: string[]
  
  // Optional scheduling fields (populated after schedule generation)
  scheduledStart?: Date | null

  scheduledEnd?: Date | null

  assignedRunwayId?: string | null

  assignedGateId?: string | null

  unscheduledReason?: string | null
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