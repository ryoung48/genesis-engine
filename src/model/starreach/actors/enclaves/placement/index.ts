import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_PLACEMENT } from "@/model/starreach/actors/placement"
import type { PickParams, StarParams, StationParams } from "@/model/starreach/actors/enclaves/placement/types"
import type { StateRef } from "@/model/starreach/actors/enclaves/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"

const TABLE = TABLES.enclaves()
const C = TABLE.constants[0]
const RELAX_SCALES = [1, 0.5, 0]
const COUNTRIES = new Map(TABLE.countries.map((row) => [row.id, row]))

function stars({ row }: StarParams): Set<string> {
	if (row.star.kind === "class") return new Set([row.star.id])
	return new Set(TABLES.starClasses().randomizers.find((entry) => entry.id === row.star.id)!.stars)
}

function blocked({ state }: StateRef): Set<number> {
	const found = new Set<number>(state.actors.primitives.map((entry) => entry.system))
	for (const bypass of state.actors.bypasses) found.add(bypass.a).add(bypass.b)
	for (const site of state.actors.fauna.sites) found.add(site.system)
	for (const fleet of state.fleets.fleets) found.add(fleet.system)
	return found
}

function pick({ state, taken, row }: PickParams): number[] {
	const shape = TABLES.galaxyShapes().shapes.find((entry) => entry.id === state.galaxy.shape)!
	const reserved = blocked({ state })
	const allowed = stars({ row })
	for (const scale of RELAX_SCALES) {
		const minSqDistance = shape.countries.minSqDistBetween * scale
		const open = ACTOR_PLACEMENT.free({ state, minJumps: C.minJumps, taken, minSqDistance }).filter((system) => !reserved.has(system) && allowed.has(state.worlds.systems.starClass[system]!))
		if (open.length > 0) return open
	}
	return []
}

function station({ state, empire, system }: StationParams): void {
	OUTPOSTS.claim({ state, empire, system })
	ACTOR_EMPIRES.survey({ state, empire, systems: [system] })
}

function place({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const taken: number[] = [...state.galaxy.homes]
	for (const row of TABLE.systems) {
		const open = pick({ state, taken, row })
		if (open.length === 0) continue
		const system = rng.choice(open)
		const holder = ACTOR_ROSTER.ofKind({ state, kind: "enclave" }).find((record) => record.type === row.country)
		if (holder !== undefined) station({ state, empire: holder.empire, system })
		else {
			const country = COUNTRIES.get(row.country)!
			ACTOR_EMPIRES.create({ state, kind: "enclave", type: country.id, system, archetype: "biological", ethicWeights: { [country.ethic]: 1 }, authority: country.authority, civics: [], techTier: C.techTier, resources: {}, pops: 0, cluster: -1, personality: "" })
		}
		taken.push(system)
	}
}

export const ENCLAVE_PLACEMENT = { place, pick } // M31 pick shared with the Caravaneer home
