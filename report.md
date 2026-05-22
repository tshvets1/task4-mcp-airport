**Summary**

**Scheduling Approach**
- **Algorithm type:** Deterministic, greedy, dependency-aware allocator.
- **High-level flow:**
  - Filter out cancelled flights.
  - Sort flights by priority, then creation time, then flight number
  - Topologically order flights to respect dependencies and detect cycles 
  - Allocate resources (runway, gate, crew) per flight in topological order using a minute-by-minute greedy search 
  - Return assignments, unscheduled flights with diagnostic reasons, and simple metadata.


**How the Schedule Works (Detailed Explanation)**
1. `generateSchedule(input)` is the scheduler entry point  It:
	- Filters out flights with status `CANCELLED`.
	- Calls `sortFlights` to apply priority and deterministic tie-breakers (priority → `createdAt` → `flightNumber`).
	- Calls `topoSortFlights` to produce an ordering that respects dependencies. If a cycle is detected, every active flight is marked unscheduled with `Circular dependency detected`.
	- Sanitizes dependencies: removes edges that point to flights not present (for example, cancelled flights) so missing dependencies don't block the schedule.
	- Calls `allocateFlights` with the ordered flight list.

2. `allocateFlights(orderedFlights, input)` iterates flights in topological order and attempts to assign a runway, gate, and crew concurrently: 
	- Compute `candidateStart`: the max of schedule start and dependency end times plus the configured `dependencyBufferMinutes` (if the flight depends on others).
	- For each candidate minute until `scheduleStart + maxSchedulingHorizonHours`, compute `candidateEnd = candidateStart + operationDurationMinutes`.
	- Check three resource constraints at that minute window:
	  - **Crew**: count overlapping crew allocations and require it to be < `groundCrewCount`.
	  - **Gates**: call `isGateAvailable` for all gates (which checks active flag and turnaround buffer) and pick the first available gate.
	  - **Runways**: iterate runways (sorted by length ascending) and call `isRunwayAvailable`, which enforces runway activity, length requirements, and *separation* with previously assigned runway operations. `getRequiredSeparation` returns separation minutes depending on operation types and scheduler config.
	- If a runway + gate + crew are simultaneously available, create a `FlightAssignment` (with `scheduledStart`/`scheduledEnd`) and record runway, gate, and crew allocations so later checks see the reservation.
	- If no slot is found before the scheduling horizon is exceeded, the flight is marked unscheduled with a composed reason (e.g., no runway/gate/crew available; plus a few sample conflict reasons).

3. The final result contains:
	- `assignments`: array of `FlightAssignment` (flightId, runwayId, gateId, scheduledStart, scheduledEnd).
	- `unscheduled`: array of `{ flightId, reason }` for flights that couldn't be scheduled.
	- `metadata`: counts and `generatedAt` timestamp.



**What's included**
- **Correct dependency handling:** dependencies are enforced and cycles are detected early with clear reasons returned by the scheduler.
- **Clear diagnostics:** unscheduled reasons are actionable and contain short details (examples include runway/gate conflict texts).
- **Modular code:** runway/gate/crew checks are separated which makes testing and tuning specific parts easier.
- **Tests** unit tests, integration tests, api tests


**Tools & Techniques Used**
- all code is written by GPT-5-mini High (free copilot's model)
- ChatGPT exmpained the overall concept, how to run mcp-inspector, where to find resources panel.. So all no-coding things were disscussed with the Chat-gpt.
- I waisted most of the time configuring the node.js project. This is the monorepo with two "entry points": api and mcp-server, and it was a problem to mix the two configs.