import { z } from "zod"

const envSchema = z.object({
  RUNWAY_COUNT: z.coerce.number().int().positive(),

  RUNWAY_LENGTHS: z.string(),

  GATE_COUNT: z.coerce.number().int().positive(),

  GROUND_CREW_COUNT: z.coerce.number().int().positive(),

  TAKEOFF_SEPARATION_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative(),

  LANDING_SEPARATION_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative(),

  MIXED_OPERATION_SEPARATION_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative(),

  GATE_TURNAROUND_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative(),

  DEPENDENCY_BUFFER_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative(),

  MAX_SCHEDULING_HORIZON_HOURS: z.coerce
    .number()
    .int()
    .positive(),
})

export const env = envSchema.parse(process.env)

export const parsedRunwayLengths =
  env.RUNWAY_LENGTHS.split(",").map((v) =>
    Number(v.trim()),
  )