import dotenv from "dotenv"
import path from "path"
import { z } from "zod"

// Attempt to load a repository-level .env first (when running from repo root),
// then fall back to a package-relative .env. Safe to call multiple times.
try {
  dotenv.config({ path: path.resolve(process.cwd(), ".env") })
} catch (_) {}

try {
  dotenv.config({ path: path.resolve(__dirname, "../../../../.env") })
} catch (_) {}

const envSchema = z.object({
  RUNWAY_COUNT: z.coerce.number().int().nonnegative(),

  RUNWAY_LENGTHS: z.string(),

  GATE_COUNT: z.coerce.number().int().nonnegative(),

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

export const parsedRunwayLengths = env.RUNWAY_LENGTHS
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean)
  .map((v) => {
    const n = Number(v)
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
      throw new Error(
        `Invalid RUNWAY_LENGTHS entry: ${v} (each value must be a positive integer)`,
      )
    }

    return n
  })

if (parsedRunwayLengths.length < env.RUNWAY_COUNT) {
  throw new Error(
    `Invalid configuration: RUNWAY_LENGTHS must contain at least ${env.RUNWAY_COUNT} comma-separated values, got ${parsedRunwayLengths.length} — "${env.RUNWAY_LENGTHS}"`,
  )
}

// Centralized, lightweight app-level configuration defaults. Use these
// values across apps as a single source of truth; per-process env vars
// (e.g. PORT) still take precedence when set.
export const appConfig = {
  apiPort: process.env.API_PORT ? Number(process.env.API_PORT) : 3000,
  mcpPort: process.env.MCP_PORT ? Number(process.env.MCP_PORT) : 3010,
  host: process.env.HOST ?? "0.0.0.0",
  apiBaseUrl: process.env.API_BASE_URL ?? "http://localhost:3000",
}