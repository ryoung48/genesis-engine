import type { JobId } from "@/model/starreach/modifiers/types"
import type { JobsParams } from "@/model/starreach/starbases/rings/jobs/types"

function of({ state, colony }: JobsParams): Partial<Record<JobId, number>> {
	const found: Partial<Record<JobId, number>> = {}
	const host = state.colonies[colony]!
	for (const ring of state.starbases.rings) {
		if (ring.body !== host.body || ring.empire !== host.empire) continue
		for (const [job, amount] of Object.entries(ring.jobs)) found[job as JobId] = (found[job as JobId] ?? 0) + amount
	}
	return found
}

export const RING_JOBS = { of }
