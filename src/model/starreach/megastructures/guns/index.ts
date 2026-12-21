import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COMBAT } from "@/model/starreach/combat"
import type { EmpireGunsParams, GunParams, GunResult, RangeParams } from "@/model/starreach/megastructures/guns/types"
import { MEGASTRUCTURE_COOLDOWNS } from "@/model/starreach/megastructures/cooldowns"
import type { MegaSite } from "@/model/starreach/megastructures/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.megastructures()
const CONSTANTS = TABLE.constants[0]!
const STAGES = new Map(TABLE.megastructureStages.map((row) => [row.id, row]))
const STAGE_PREFIX = "dyson-gun-"
const ENERGY = "energy"
const SHIELD_BUILDINGS = ["planetary-shield-generator"] // has_planetary_shield_building also accepts the ozone thickener, which is not in the tree

function isActive({ site }: { site: MegaSite }): boolean {
	return site.target === "" && STAGES.get(site.stage)?.onComplete === "dyson-gun-active"
}

function divisorOf({ site }: { site: MegaSite }): number {
	return CONSTANTS.gunDamageDivisors[Number(site.stage.slice(STAGE_PREFIX.length)) - 1]!
}

function inRange({ state, site, system }: RangeParams): boolean {
	const { positions } = state.galaxy
	return Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!) <= STAGES.get(site.stage)!.reach
}

function validate({ state, command, site }: GunParams): GunResult {
	if (!isActive({ site })) return { accepted: false, reason: "wrong-stage" }
	if (!Number.isInteger(command.system) || command.system < 0 || command.system >= state.worlds.systems.count) return { accepted: false, reason: "unknown-system" }
	if (!MEGASTRUCTURE_COOLDOWNS.ready({ state, kind: "gun", id: site.id })) return { accepted: false, reason: "cooldown" }
	if (!inRange({ state, site, system: command.system })) return { accepted: false, reason: "out-of-range" }
	if (state.colonies.some((colony) => colony.system === command.system && colony.empire === command.empire)) return { accepted: false, reason: "own-colony" }
	if (state.stockpiles[command.empire]!.resources[ENERGY] <= 0) return { accepted: false, reason: "no-charge" }
	return { accepted: true }
}

function devastate({ state, site, system }: RangeParams): void {
	const index = Number(site.stage.slice(STAGE_PREFIX.length)) - 1
	for (const colony of state.colonies) {
		if (colony.system !== system) continue
		const shielded = colony.buildings.some((built) => SHIELD_BUILDINGS.includes(built.id))
		DEVASTATION.add({ state, colony: colony.id, amount: shielded ? CONSTANTS.gunShieldedDevastation[index]! : CONSTANTS.gunDevastation[index]! })
	}
}

function fire({ state, command, site }: GunParams): void {
	const stock = state.stockpiles[command.empire]!.resources
	const charge = stock[ENERGY]
	stock[ENERGY] = 0
	COMBAT.strike({ state, system: command.system, damage: charge / divisorOf({ site }) })
	if (charge >= CONSTANTS.gunDevastationEnergy) devastate({ state, site, system: command.system })
	MEGASTRUCTURE_COOLDOWNS.start({ state, kind: "gun", id: site.id, days: CONSTANTS.gunCooldownDays })
	MEGASTRUCTURE_COOLDOWNS.start({ state, kind: "target", id: command.system, days: CONSTANTS.gunTargetLockDays })
}

function ofEmpire({ state, empire }: EmpireGunsParams): MegaSite[] {
	return state.megastructures.sites.filter((site) => site.empire === empire && isActive({ site }))
}

export const MEGASTRUCTURE_GUNS = { validate, fire, ofEmpire, inRange }
