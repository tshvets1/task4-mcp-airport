# AIport — Quick start

This repository contains the AIport scheduler and related workspace packages. The instructions below explain how to install dependencies, run tests, and start the API app added in this branch.

## What I added (summary)

- API app: [apps/api/package.json](apps/api/package.json)
- Fastify app entrypoints: [apps/api/src/app.ts](apps/api/src/app.ts), [apps/api/src/server.ts](apps/api/src/server.ts)
- Prisma client used by the API: [apps/api/src/lib/prisma.ts](apps/api/src/lib/prisma.ts)
- Repositories: [apps/api/src/repositories/flights.repository.ts](apps/api/src/repositories/flights.repository.ts), [apps/api/src/repositories/airport.repository.ts](apps/api/src/repositories/airport.repository.ts)
- Services: [apps/api/src/services/scheduler.service.ts](apps/api/src/services/scheduler.service.ts), [apps/api/src/services/airport.service.ts](apps/api/src/services/airport.service.ts)
- Types: [apps/api/src/types/airport-status.ts](apps/api/src/types/airport-status.ts)
- Routes: [apps/api/src/routes/flights.routes.ts](apps/api/src/routes/flights.routes.ts), [apps/api/src/routes/schedule.routes.ts](apps/api/src/routes/schedule.routes.ts), [apps/api/src/routes/airport.routes.ts](apps/api/src/routes/airport.routes.ts)
- Tests added under `packages/core`:
	- Unit tests for services: [packages/core/src/services/__tests__/scheduler.service.test.ts](packages/core/src/services/__tests__/scheduler.service.test.ts), [packages/core/src/services/__tests__/airport.service.test.ts](packages/core/src/services/__tests__/airport.service.test.ts)
	- Integration tests (mocked Prisma + scheduler): [packages/core/src/integration/api.integration.test.ts](packages/core/src/integration/api.integration.test.ts)

These files implement a simple HTTP API that uses the existing pure scheduler (`@airport/core`) and persists data via Prisma.

## Prerequisites

- Node.js (recommended: 18 or 20 LTS)
- pnpm (install via `corepack enable` or `npm i -g pnpm`)
- Git

Note: Some apps in `apps/` use a database (Postgres) and Prisma. If you plan to run those apps locally, set up PostgreSQL and the appropriate environment variables.

## Install dependencies

Run from the repository root:

```powershell
pnpm install
```

This installs dependencies for the whole workspace and links local packages together. If you ever see a runtime error like `Cannot find module '@airport/core'` or `@airport/shared`, run:

```powershell
pnpm -w install
```

That ensures workspace packages are linked into each app's `node_modules`.

## Run tests

Run all tests in `@airport/core` (includes unit + integration tests added):

```powershell
pnpm --filter @airport/core test
```

Run the full workspace test matrix (if defined) with:

```powershell
pnpm -w test
```

## Run the API (development)

Install the dev runtime used by the API (if not already installed):

```powershell
pnpm --filter @airport/api add -D tsx
```

Start the API in development mode (watch + auto-restart):

```powershell
pnpm --filter @airport/api dev
```

The API exposes these endpoints:

- Flights
	- POST `/flights` — create a flight
	- POST `/flights/:id/cancel` — cancel a flight
- Schedule
	- POST `/schedule/generate` — generate the schedule (calls the pure scheduler)
- Airport
	- GET `/airport/status` — return counts (`queued`, `scheduled`, `unscheduled`, `cancelled`, `takeoffs`, `landings`)
	- POST `/airport/reset` — deletes flight records and resets airport state

Quick curl checks:

```bash
curl -X POST http://localhost:3000/airport/reset

curl -X POST http://localhost:3000/flights \
	-H "Content-Type: application/json" \
	-d '{
		"flightNumber":"SU100",
		"priority":"HIGH",
		"operationType":"TAKEOFF",
		"requiredRunwayLength":2000,
		"operationDurationMinutes":10,
		"dependencies":[]
	}'

curl -X POST http://localhost:3000/schedule/generate

curl http://localhost:3000/airport/status
```

## Troubleshooting & notes

- If the API fails with `Cannot find module '@airport/core'` or `@airport/shared`, ensure workspace packages are linked by running `pnpm -w install` from the repository root.
- Tests added to `@airport/core` include mocked integration tests which do not require a running database. They use mocked `prisma` and a mocked scheduler to exercise the HTTP routes and service orchestration.
- If you want to run end-to-end tests against a real database, I can add a lightweight Prisma test setup using SQLite for CI and local runs.

## Next suggestions

- Extract shared test utilities (mock factories) into `packages/core/test-utils` to avoid duplication.
- Add CI (GitHub Actions) to run `pnpm -w install` and `pnpm --filter @airport/core test` on PRs.
- Add optional integration tests that spin up a temporary SQLite/Prisma instance for end-to-end verification.

If you'd like, I can implement any of the suggestions above — tell me which one to do next.

