import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import type { FleetParams, MixParams, TemplateParams } from "@/model/starreach/actors/fauna/spawn/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const CLASSES = new Map(TABLES.fauna().shipClasses.map((row) => [row.id, row]))

function mix({ state, system, country, mix: ships, wanders }: MixParams): void {
	const empire = FAUNA_SPECIES.actorFor({ state, country, system })
	const fleet = ACTOR_FLEETS.spawn({ state, empire, system, mix: ships.map((entry) => ({ ship: entry.design, count: entry.count })) })
	const salvage = ships.reduce((total, entry) => total + CLASSES.get(entry.design)!.salvageEnergy * entry.count, 0)
	state.actors.fauna.fleets.push({ fleet: fleet.id, home: system, system, country, wanders, salvage })
}

function fleet({ state, system, row }: FleetParams): void {
	mix({ state, system, country: row.country, mix: row.ships, wanders: FAUNA_SPECIES.country({ country: row.country }).wanders && !row.garrison })
}

function template({ state, system, template: row }: TemplateParams): void {
	const rng = STATE.rng({ state })
	for (const draw of row.draws) {
		const choice = draw.choices.length === 1 ? draw.choices[0]! : rng.weightedChoice(draw.choices.map((entry) => ({ v: entry, w: entry.weight })))
		for (const entry of choice?.fleets ?? []) fleet({ state, system, row: entry })
	}
}

export const FAUNA_SPAWN = { mix, fleet, template }
