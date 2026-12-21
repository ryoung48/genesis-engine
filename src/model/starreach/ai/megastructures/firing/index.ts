import { COMBAT } from "@/model/starreach/combat"
import type { EmpireFiringParams, TargetParams } from "@/model/starreach/ai/megastructures/firing/types"
import { COMMANDS } from "@/model/starreach/commands"
import { MEGASTRUCTURE_COOLDOWNS } from "@/model/starreach/megastructures/cooldowns"
import { MEGASTRUCTURE_GUNS } from "@/model/starreach/megastructures/guns"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.megastructures().constants[0]!
const HOSTILE_FLEET_WEIGHT = 10 // scripted_actions/04_dyson_gun.txt 30-47
const STARHOLD_WEIGHT = 5 // scripted_actions/04_dyson_gun.txt 61-68
const STARHOLD_RANK = STARBASE_CATALOG.rankOf({ id: "starhold" })

function weightOf({ state, empire, system }: TargetParams): number {
	if (!MEGASTRUCTURE_COOLDOWNS.ready({ state, kind: "target", id: system })) return 0
	let hostile = false
	for (const fleet of state.fleets.fleets) {
		if (fleet.system !== system || fleet.travelLeft > 0) continue
		if (fleet.empire === empire) return 0
		if (fleet.role === "military" && COMBAT.hostile({ state, a: empire, b: fleet.empire })) hostile = true
	}
	if (!hostile) return 0
	const outpost = state.territory.outposts.find((row) => row.system === system)
	const fortress = outpost !== undefined && COMBAT.hostile({ state, a: empire, b: outpost.empire }) && STARBASE_RECORDS.read({ state, system, empire: outpost.empire }).level >= STARHOLD_RANK
	return HOSTILE_FLEET_WEIGHT + (fortress ? STARHOLD_WEIGHT : 0)
}

function fire({ state, empire }: EmpireFiringParams): boolean {
	const stock = state.stockpiles[empire]!
	if (stock.resources.energy < CONSTANTS.gunMinEnergy || stock.net.energy <= 0) return false
	for (const site of MEGASTRUCTURE_GUNS.ofEmpire({ state, empire })) {
		let best = -1
		let bestWeight = 0
		for (let system = 0; system < state.worlds.systems.count; system++) {
			const weight = weightOf({ state, empire, system })
			if (weight <= bestWeight || !MEGASTRUCTURE_GUNS.inRange({ state, site, system })) continue
			best = system
			bestWeight = weight
		}
		if (best < 0) continue
		const command = { kind: "fire-dyson-gun", empire, site: site.id, system: best } as const
		if (!COMMANDS.validate({ state, command }).accepted) continue
		COMMANDS.apply({ state, command })
		return true
	}
	return false
}

export const AI_MEGASTRUCTURE_FIRING = { fire }
