import { BODIES } from "@/model/starreach/generation/bodies"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import type { BuildingCheckParams, ModuleCheckParams, RejectionResult, StationCheckParams } from "@/model/starreach/starbases/requirements/types"
import type { StarbaseSite } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

const ICE_CLASSES: readonly string[] = ["frozen", "ice-asteroid"]

function siteHolds({ state, empire, system, site }: { state: GameState; empire: number; system: number; site: StarbaseSite }): boolean {
	switch (site) {
		case "nebula":
			return state.worlds.systems.inNebula[system] === 1
		case "own-colony":
			return state.colonies.some((colony) => colony.empire === empire && colony.system === system)
		case "multiple-star-or-black-hole":
			return state.worlds.systems.starClass[system] === "black-hole" || MEGASTRUCTURE_SITES.starKind(state.worlds.systems.starClass[system]!) === "multiple"
		case "ice-source":
			return BODIES.ofSystem({ state, system }).some((body) => ICE_CLASSES.includes(state.worlds.bodies.classId[body]!))
	}
}

function builtCount({ state, empire, id }: { state: GameState; empire: number; id: string }): number {
	let count = 0
	for (const base of state.starbases.bases) {
		if (base.empire !== empire) continue
		count += base.modules.filter((module) => module === id).length + base.buildings.filter((building) => building === id).length
		count += base.queue.filter((order) => order.target === id).length
	}
	return count
}

function blocked({ starbase, excludes }: { starbase: { modules: string[]; buildings: string[]; queue: { target: string }[] }; excludes: string[] }): boolean {
	return excludes.some((id) => starbase.modules.includes(id) || starbase.buildings.includes(id) || starbase.queue.some((order) => order.target === id))
}

function module({ state, starbase, row }: ModuleCheckParams): RejectionResult {
	if (!STARBASE_EFFECTS.holds({ state, empire: starbase.empire, predicate: row.potential })) return "not-available"
	if (blocked({ starbase, excludes: row.excludes })) return "excluded"
	return null
}

function building({ state, starbase, row }: BuildingCheckParams): RejectionResult {
	const { empire, system } = starbase
	if (!STARBASE_EFFECTS.holds({ state, empire, predicate: row.potential })) return "not-available"
	if (!row.requiresSites.every((site) => siteHolds({ state, empire, system, site }))) return "wrong-site"
	if (blocked({ starbase, excludes: row.excludes })) return "excluded"
	if (row.empireLimit > 0 && builtCount({ state, empire, id: row.id }) >= row.empireLimit) return "empire-limit"
	return null
}

function station({ state, empire, system, row }: StationCheckParams): RejectionResult {
	if (!STARBASE_EFFECTS.holds({ state, empire, predicate: row.potential })) return "not-available"
	if (!row.sites.every((site) => siteHolds({ state, empire, system, site }))) return "wrong-site"
	return null
}

export const STARBASE_REQUIREMENTS = { module, building, station }
