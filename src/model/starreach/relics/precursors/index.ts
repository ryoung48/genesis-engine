import { GRAPH } from "@/model/shared/graph"
import { RNG } from "@/model/shared/random/rng"
import type { PrecursorRef } from "@/model/starreach/relics/precursors/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { TABLES } from "@/model/starreach/tables"
import type { PrecursorRow } from "@/model/starreach/tables/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import type { SurveyedParams } from "@/model/starreach/events/types"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { ECONOMY } from "@/model/starreach/economy"
import { FLAGS } from "@/model/starreach/flags"

const TABLE = TABLES.archaeology()
const SPECIAL = new Set(TABLES.specialSystems().spawns.map((spawn) => spawn.id))
const MIN_JUMPS = TABLES.actors().constants[0].guardianSystemMinJumps

function choose({ state }: StepParams): void {
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [...state.galaxy.homes], maxHops: Number.MAX_SAFE_INTEGER })
	const taken = new Set<number>()
	state.relics.precursors = []
	for (const row of TABLE.precursors) {
		const rng = RNG.createStringRng({ seed: `${state.seed}:precursor:${row.id}` })
		const open: number[] = []
		for (let system = 0; system < state.galaxy.systemCount; system++) {
			if (dist[system]! >= MIN_JUMPS && state.galaxy.systemOwner[system]! < 0 && !SPECIAL.has(state.worlds.systems.template[system]!) && !taken.has(system)) open.push(system)
		}
		if (open.length === 0) continue
		const system = rng.choice(open)
		taken.add(system)
		state.relics.precursors.push({ id: row.id, system })
	}
}

function introduced({ state, empire }: Pick<PrecursorRef, "state" | "empire">): boolean {
	return TABLE.introFlags.some((flag) => FLAGS.value({ state, empire, flag }) > 0)
}

function take({ state, empire, system }: PrecursorRef): PrecursorRow | undefined {
	if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || introduced({ state, empire })) return undefined
	const index = state.relics.precursors.findIndex((site) => site.system === system)
	if (index < 0) return undefined
	const [site] = state.relics.precursors.splice(index, 1)
	return TABLE.precursors.find((row) => row.id === site!.id)
}

function introduce({ state, surveyed }: SurveyedParams): void {
	for (const { empire, system } of surveyed) {
		const intro = take({ state, empire, system })
		const body = ARCHAEOLOGY.hostBody({ state, system })
		if (intro === undefined || body === ARCHAEOLOGY.NO_BODY) continue
		const rng = RNG.createStringRng({ seed: `${state.seed}:precursor-intro:${intro.id}:${empire}` })
		STORY_EFFECTS.apply({ state, empire, ops: intro.ops, where: { system, body }, rng })
	}
}

function originSites({ state }: StepParams): void {
	for (const row of TABLE.originSites) {
		for (let empire = 0; empire < state.empireTypes.length; empire++) {
			if (state.empireTypes[empire]!.origin !== row.origin) continue
			const rng = RNG.createStringRng({ seed: `${state.seed}:origin-site:${row.origin}:${empire}` })
			STORY_EFFECTS.apply({ state, empire, ops: row.ops, where: { system: state.galaxy.homes[empire]!, body: ECONOMY.homeBody({ state, empire }) }, rng })
		}
	}
}

export const PRECURSORS = { choose, introduce, originSites }
