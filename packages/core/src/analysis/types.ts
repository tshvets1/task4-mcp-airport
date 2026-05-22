export interface BottleneckResult {
  chain: string[]

  // Sum of operationDurationMinutes along the chain (backward-compatible)
  totalDurationMinutes: number

  // Optional: total elapsed minutes for the chain based on scheduled times
  // (calculated from earliest scheduledStart to latest scheduledEnd when available)
  totalElapsedMinutes?: number
}
