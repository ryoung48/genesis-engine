import { BODIES } from "@/model/starreach/generation/bodies"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import type { PoorTargets, PoorTargetsEntry, PoorTargetsParams } from "@/model/starreach/research/poor-targets/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"

const POOR_HABITABILITY = 0.5
const COLONIZABLE = new Set(TABLES.planetClasses().classes.filter((row) => row.colonizable).map((row) => row.id))
const CACHE = new WeakMap<GameState, Map<number, PoorTargetsEntry>>()

function scan({ state, empire }: PoorTargetsParams): PoorTargets {
	const species = state.species[empire]!
	const colonized = new Set(state.colonies.map((colony) => colony.body))
	const { classId } = state.worlds.bodies
	const { systemOwner } = state.galaxy
	const poorClass = new Map<string, boolean>()
	let border = false
	let owned = false
	for (let system = 0; system < systemOwner.length && !(border && owned); system++) {
		if (systemOwner[system] !== empire) continue
		for (const body of BODIES.ofSystem({ state, system })) {
			if (BODIES.isStar({ state, body }) || !COLONIZABLE.has(classId[body]!)) continue
			let poor = poorClass.get(classId[body]!)
			if (poor === undefined) {
				poor = SPECIES_HABITABILITY.of({ species, planetClass: classId[body]!, homeworld: false }) < POOR_HABITABILITY
				poorClass.set(classId[body]!, poor)
			}
			if (!poor) continue
			if (colonized.has(body)) owned = true
			else border = true
			if (border && owned) break
		}
	}
	return { border, owned }
}

function of({ state, empire }: PoorTargetsParams): PoorTargets {
	const perEmpire = CACHE.get(state) ?? new Map<number, PoorTargetsEntry>()
	CACHE.set(state, perEmpire)
	const cached = perEmpire.get(empire)
	if (cached !== undefined && cached.day === state.day) return cached.found
	const found = scan({ state, empire })
	perEmpire.set(empire, { day: state.day, found })
	return found
}

export const POOR_TARGETS = { of }
