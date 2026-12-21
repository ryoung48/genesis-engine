import type { BodyParams, EmpireParams, FoundParams, ReconcileParams, SystemParams } from "@/model/starreach/starbases/rings/records/types"
import type { Ring } from "@/model/starreach/starbases/rings/types"
import { TABLES } from "@/model/starreach/tables"

const FIRST_TIER = TABLES.rings().ringLevels[0]!

function ofBody({ state, body }: BodyParams): Ring | undefined {
	return state.starbases.rings.find((ring) => ring.body === body)
}

function ofSystem({ state, system }: SystemParams): Ring[] {
	return state.starbases.rings.filter((ring) => ring.system === system)
}

function ofEmpire({ state, empire }: EmpireParams): Ring[] {
	return state.starbases.rings.filter((ring) => ring.empire === empire)
}

function found({ state, empire, body }: FoundParams): Ring {
	const system = state.worlds.bodies.system[body]!
	const ring: Ring = {
		empire,
		system,
		level: 0,
		modules: [],
		buildings: [],
		platforms: 0,
		queue: [],
		derived: { detection: 0, weaponRange: 0, hangars: [] },
		body,
		jobs: {},
	}
	state.starbases.rings.push(ring)
	const outpost = state.territory.outposts.find((row) => row.system === system)
	if (outpost !== undefined) {
		outpost.hp += FIRST_TIER.hp
		outpost.armor += FIRST_TIER.armor
	}
	return ring
}

function reconcile({ state }: ReconcileParams): void {
	state.starbases.rings = state.starbases.rings.filter((ring) => {
		const colony = state.colonies.find((row) => row.body === ring.body)
		if (colony === undefined) return false
		ring.empire = colony.empire
		return true
	})
}

export const RING_RECORDS = { ofBody, ofSystem, ofEmpire, found, reconcile }
