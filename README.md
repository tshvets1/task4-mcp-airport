# aiport — MCP-based Airport Scheduler

Prerequisites
- Node.js 18+ and pnpm

Install
- From the repository root run:

```bash
pnpm -w install
```

`pnpm --filter @airport/mcp-server -- run dev`

ensure the server started correctly,
there should be a line: 
MCP server listening on 0.0.0.0:3010 -> API http://localhost:3000

For your mcp client:
transport type: http,
mcp url:
http://localhost:3010/mcp

Configuration

Environment variables — business logic


| Variable | Possible value | Description |
|---|---:|---|
| `RUNWAY_COUNT` | int, >= 0 (example: `2`) | Number of runways modeled by the scheduler. |
| `RUNWAY_LENGTHS` | CSV of ints (meters) (example: `3000,2500`) | Length in meters for each runway; parsed into an array and used to check runway suitability. Number of entries should be >= `RUNWAY_COUNT`. |
| `GATE_COUNT` | int, >= 0 (example: `4`) | Number of gates available for scheduling. |
| `GROUND_CREW_COUNT` | int, > 0 (example: `5`) | Number of ground-crew units available concurrently; used to limit simultaneous operations. |
| `TAKEOFF_SEPARATION_MINUTES` | int, >= 0 (example: `3`) | Minimum minutes separation between successive takeoffs on the same runway. |
| `LANDING_SEPARATION_MINUTES` | int, >= 0 (example: `3`) | Minimum minutes separation between successive landings on the same runway. |
| `MIXED_OPERATION_SEPARATION_MINUTES` | int, >= 0 (example: `4`) | Minimum minutes separation when mixing takeoffs and landings. |
| `GATE_TURNAROUND_MINUTES` | int, >= 0 (example: `15`) | Minutes reserved at a gate between operations (turnaround time). |
| `DEPENDENCY_BUFFER_MINUTES` | int, >= 0 (example: `2`) | Extra buffer after a dependency completes before a dependent flight can start. |
| `MAX_SCHEDULING_HORIZON_HOURS` | int, >= 0 (example: `24`) | How many hours ahead the scheduler will search for a slot. |

MCP resources (read-only)
- `flights_queue` — Current flights queue and statuses
- `runways` — Runway availability and usage
- `schedule` — Chronological timeline of scheduled operations

MCP tools
- `submit_flight` — Submit a flight to the API. Input: `flightNumber`, `priority` (`HIGH|MEDIUM|LOW`), `operationType` (`DEPARTURE|ARRIVAL`), `requiredRunwayLength`, `operationDurationMinutes`, optional `dependencies`.
- `generate_schedule` — Trigger schedule generation.
- `get_airport_status` — Get current airport status and metrics.
- `cancel_flight` — Cancel a flight; accepts `id` or `flightNumber`.
- `reset_airport` — Reset airport to empty state.
- `get_flights` — Retrieve current flight queue and statuses (read-only).
- `get_runways` — Retrieve runways and their availability (read-only).
- `get_schedule` — Retrieve the latest schedule assignments and timeline (read-only).
- `bottleneck_analysis` — Run bottleneck analysis over scheduled flights only (ignores queued, unscheduled, and cancelled flights).

