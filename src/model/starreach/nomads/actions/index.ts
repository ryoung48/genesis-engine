import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_RELOCATE } from "@/model/starreach/nomads/relocate"
import type { ActionRef, DistanceParams, ExodusParams, SystemEffectParams } from "@/model/starreach/nomads/actions/types"
import type { NomadResult, StateRef } from "@/model/starreach/nomads/types"

const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const EXODUS = "exodus-jump"
const EXODUS_MODULE = "arkship-exodus-jump" // common/starbase_modules/00_arkship_spinal_modules.txt:254
const EXODUS_PROGRESS = 60 // common/scripted_variables/10_scripted_variables_nomads.txt:403 @arkship_exodus_jump_required_progress
const EXODUS_COOLDOWN = 1800 // :404 @arkship_exodus_jump_cooldown
const EXODUS_COST = 10000 // :405 @arkship_exodus_jump_cost (energy)
const EXODUS_DAMAGE = 10000 // common/scripted_effects/nomads_effects.txt:4891 damage_ship amount
const EXODUS_DEVASTATION = 33 // nomads_effects.txt:4927 add_planet_devastation
const RANGE_BY_RADIUS: [number, number][] = [[200, 300], [300, 450], [400, 600], [Number.POSITIVE_INFINITY, 700]] // 00_arkship_spinal_modules.txt:295-326 catapult_range_base by galaxy_radius (tiny, small, medium, large and huge)

function rangeOf({ state }: Pick<ActionRef, "state">): number {
	return RANGE_BY_RADIUS.find(([radius]) => state.galaxy.radius <= radius)![1]
}

function distance({ state, from, to }: DistanceParams): number {
	const { positions } = state.galaxy
	return Math.hypot(positions[from * 2]! - positions[to * 2]!, positions[from * 2 + 1]! - positions[to * 2 + 1]!)
}

function exodus({ state, arkship, system }: ExodusParams): NomadResult {
	if (arkship.spinal !== EXODUS_MODULE) return { accepted: false, reason: "not-available" }
	if (arkship.disabled || arkship.action !== null || arkship.destination >= 0 || arkship.harvestBody >= 0 || system === arkship.system) return { accepted: false, reason: "busy" }
	if (state.day < (arkship.cooldowns[EXODUS] ?? 0)) return { accepted: false, reason: "cooldown" }
	if (RELATIONS.closedRule({ state, empire: arkship.empire, system })) return { accepted: false, reason: "closed" } // can_enter_system_by_jump_trigger
	if (distance({ state, from: arkship.system, to: system }) > rangeOf({ state })) return { accepted: false, reason: "out-of-range" }
	const stock = state.stockpiles[arkship.empire]!.resources
	if (stock.energy < EXODUS_COST) return { accepted: false, reason: "unaffordable" }
	stock.energy -= EXODUS_COST
	arkship.action = { kind: EXODUS, target: system, remaining: EXODUS_PROGRESS / NOMAD_HARVEST.actionSpeed({ state, empire: arkship.empire }) }
	return { accepted: true }
}

function aftermath({ state, arkship, system }: SystemEffectParams): void {
	const owner = state.galaxy.systemOwner[system]!
	for (const other of state.actors.nomads.arkships) {
		if (other.system !== system || other.empire === arkship.empire) continue
		NOMAD_ARMS.strike({ arkship: other, amount: EXODUS_DAMAGE }) // arkship_exodus_jump_system_effects damages every ship of another controller
		OPINION.add({ state, holder: other.empire, target: arkship.empire, modifier: "arkship-exodus-jump" })
	}
	for (const colony of state.colonies) if (colony.system === system) DEVASTATION.add({ state, colony: colony.id, amount: EXODUS_DEVASTATION })
	if (owner >= 0 && owner !== arkship.empire) OPINION.add({ state, holder: owner, target: arkship.empire, modifier: "arkship-exodus-jump" })
}

function jump({ state, arkship }: ActionRef): void {
	const target = arkship.action!.target
	const origin = arkship.system
	aftermath({ state, arkship, system: origin }) // on_arkship_exodus_jump, nomads.4600: the departure system
	for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === arkship.empire && entry.system === origin)) NOMAD_RELOCATE.fleet({ fleet, system: target }) // nomads.4650: every mobile fleet of the controller follows
	NOMAD_RELOCATE.to({ state, arkship, system: target })
	aftermath({ state, arkship, system: target }) // nomads.4650: the arrival system
	arkship.action = null
	arkship.cooldowns[EXODUS] = state.day + EXODUS_COOLDOWN
}

function month({ state }: StateRef): void {
	for (const arkship of state.actors.nomads.arkships) {
		if (arkship.action === null || arkship.disabled) continue
		arkship.action.remaining -= DAYS_PER_MONTH
		if (arkship.action.remaining <= 0) jump({ state, arkship })
	}
}

export const NOMAD_ACTIONS = { exodus, month, rangeOf }
