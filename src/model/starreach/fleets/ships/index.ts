import { CLOAK } from "@/model/starreach/detection/cloak"
import { DESIGNER } from "@/model/starreach/designs"
import type { Design } from "@/model/starreach/designs/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { FLAGS } from "@/model/starreach/flags"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { COMPONENTS } from "@/model/starreach/designs/components"
import type { CivilianCostParams, CivilianSpec, CivilianSpeedParams, CraftOfParams, DesignRef, FleetSpeedParams, KindParams, NoncombatKind, ReformParams, Ship, ShipCraft, ShipKind, ShipSpec, ShipUpkeep, SpecParams, ScaleParams, SpeedParams, UpkeepParams } from "@/model/starreach/fleets/ships/types"
import type { ModifierKey } from "@/model/starreach/modifiers/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { HullId } from "@/model/starreach/tables/types"

const ARMY_CONSTANTS = TABLES.armies().constants[0]
const MIN_BUILD_SPEED = 0.1
const NO_DESIGN = -1
const NO_FEDERATION = -1 // M51f
const LOCKED_DESIGN = -2
const CIVILIAN_HULL = 200
const CIVILIAN_THRUSTERS = TABLES.ships()
	.utilities.filter((row) => row.kind === "thruster" && row.hull === "corvette")
	.sort((a, b) => b.tier - a.tier)
const CIVILIAN = Object.fromEntries(
	TABLES.ships().civilians.map((row) => [
		row.id,
		{ hull: CIVILIAN_HULL, speed: row.id === "transport" ? ARMY_CONSTANTS.transportSpeed : row.speed, buildDays: row.buildDays, costs: row.costs, upkeepEnergy: row.upkeepEnergy, upkeepAlloys: row.upkeepAlloys },
	]),
) as Record<NoncombatKind, CivilianSpec>

function isCivilian(kind: ShipKind): kind is NoncombatKind {
	return kind in CIVILIAN
}

function designOf({ state, empire, design }: DesignRef): Design {
	return state.designs[empire]!.designs[design]!
}

function currentDesign({ state, empire, kind }: KindParams): number {
	if (isCivilian(kind)) return NO_DESIGN
	if (state.designs[empire] === undefined) return LOCKED_DESIGN
	return DESIGNER.current({ state, empire, hull: kind as HullId })?.id ?? LOCKED_DESIGN
}

function buildable(params: KindParams): boolean {
	if (params.kind === "transport") return false
	return isCivilian(params.kind) || currentDesign(params) >= 0
}

function scaled({ value, modifier }: ScaleParams): number {
	return value * Math.max(0, 1 + (modifier ?? 0))
}

function civilianCost({ state, empire, kind, mods }: CivilianCostParams): Record<string, number> {
	const government = state.governments[empire]!
	const context = { ...EMPIRE_TYPES.context({ species: state.species[empire]!, government, origin: state.empireTypes[empire]!.origin }), flags: FLAGS.of({ state, empire }) }
	const base = Math.max(0, 1 + (mods["ship-cost"] ?? 0))
	const classMult = kind === "colony" ? base + (mods["ship-cost:colony"] ?? 0) : base
	const cost: Record<string, number> = {}
	for (const row of CIVILIAN[kind].costs) {
		if (!CONDITIONS.evaluate({ predicate: row.when, context })) continue
		const mult = row.resource === "alloys" && kind === "colony" ? classMult + (mods["colony-ship-alloys"] ?? 0) : classMult
		cost[row.resource] = (cost[row.resource] ?? 0) + row.amount * row.mult * Math.max(0, mult)
	}
	if (kind === "colony" && (mods["colony-ship-food"] ?? 0) !== 0) cost.food = (cost.food ?? 0) + (mods["colony-ship-food"] ?? 0) * base
	return cost
}

function spec({ state, empire, kind, design }: SpecParams): ShipSpec {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const costMult = Math.max(0, 1 + (mods["ship-cost"] ?? 0))
	if (isCivilian(kind)) {
		const row = CIVILIAN[kind]
		const layers = { shield: 0, armor: 0, hull: scaled({ value: row.hull, modifier: mods["ship-hull"] }) }
		return {
			design: NO_DESIGN,
			cost: civilianCost({ state, empire, kind, mods }),
			buildDays: row.buildDays,
			upkeepEnergy: row.upkeepEnergy,
			upkeepAlloys: row.upkeepAlloys,
			upkeepFood: 0,
			upkeepEntropy: 0,
			speed: civilianSpeed({ state, empire, kind }),
			max: layers,
			regen: 0,
		}
	}
	const { stats } = designOf({ state, empire, design })
	const hull = kind as HullId
	const classCost = costMult * Math.max(0, 1 + (mods[`ship-cost:${hull}`] ?? 0) + (mods["ship-cost:military"] ?? 0))
	const cost: Record<string, number> = {}
	for (const [resource, amount] of Object.entries(stats.cost)) cost[resource] = amount * classCost
	return {
		design,
		cost,
		buildDays: Math.ceil(stats.buildDays / Math.max(MIN_BUILD_SPEED, 1 + (mods["ship-build-speed"] ?? 0) + (mods[`ship-build-speed:${hull}`] ?? 0))),
		upkeepEnergy: stats.upkeepEnergy,
		upkeepAlloys: stats.upkeepAlloys,
		upkeepFood: stats.upkeepFood,
		upkeepEntropy: stats.upkeepEntropy,
		speed: stats.speed,
		max: {
			shield: scaled({ value: stats.shield, modifier: (mods["ship-shield"] ?? 0) + stats.sizeShieldMult }),
			armor: scaled({ value: stats.armor, modifier: (mods["ship-armor"] ?? 0) + stats.sizeArmorMult }),
			hull: scaled({ value: stats.hull, modifier: (mods["ship-hull"] ?? 0) + (mods[`ship-hull:${hull}`] ?? 0) + stats.sizeHullMult }),
		},
		regen: stats.shieldRegen,
	}
}

function craftOf({ state, empire, design }: CraftOfParams): ShipCraft[] {
	if (design < 0) return []
	return designOf({ state, empire, design }).craft.map((group) => {
		const row = COMPONENTS.craft({ id: group.component })
		const capacity = group.count * row.count
		return { component: group.component, capacity, alive: capacity, launchLeft: row.launchTime }
	})
}

function create({ state, empire, kind, design }: SpecParams): Ship {
	const row = spec({ state, empire, kind, design })
	const id = state.fleets.nextShip
	state.fleets.nextShip += 1
	return { id, kind, design: row.design, layers: { ...row.max }, max: row.max, regen: row.regen, xp: 0, rank: 0, craft: craftOf({ state, empire, design: row.design }), growth: 0, federation: NO_FEDERATION }
}

function civilianSpeed({ state, empire, kind }: CivilianSpeedParams): number {
	const thruster = CIVILIAN_THRUSTERS.find((row) => PREREQUISITES.met({ state, empire, techs: row.prerequisites }))
	return CIVILIAN[kind].speed * (1 + (thruster?.value ?? 0))
}

function speedFactors({ state, empire, ship, fleet }: FleetSpeedParams) {
	const base = isCivilian(ship.kind) ? civilianSpeed({ state, empire, kind: ship.kind }) : designOf({ state, empire, design: ship.design }).stats.speed
	const mods = MODIFIERS.merge({ sets: [MODIFIERS.of({ state, scope: { kind: "empire", empire } }), MODIFIERS.of({ state, scope: { kind: "fleet", fleet } })] })
	const cloaked = 1 + CLOAK.speedMult({ strength: CLOAK.shipStrength({ state, empire, ship }) }) // M21 cloaking slows the ship
	const keys: ModifierKey[] = ["ship-speed"]
	if (ship.kind === "survey") keys.push("ship-speed:science")
	else if (!isCivilian(ship.kind)) keys.push("ship-speed:military", `ship-speed:${ship.kind}`)
	const multiplier = keys.reduce((sum, key) => sum + (mods[key] ?? 0), 1)
	return { base, cloaked, keys, multiplier, speed: base * cloaked * Math.max(0.1, multiplier) }
}

function speed(params: FleetSpeedParams): number {
	return speedFactors(params).speed
}

function upkeepOf({ state, empire, ship }: SpeedParams): ShipUpkeep {
	if (isCivilian(ship.kind)) return { energy: CIVILIAN[ship.kind].upkeepEnergy, alloys: CIVILIAN[ship.kind].upkeepAlloys, food: 0, entropy: 0 }
	const { stats } = designOf({ state, empire, design: ship.design })
	return { energy: stats.upkeepEnergy, alloys: stats.upkeepAlloys, food: stats.upkeepFood, entropy: stats.upkeepEntropy }
}

function navalSize({ state, empire, ship }: SpeedParams): number {
	return isCivilian(ship.kind) ? 0 : designOf({ state, empire, design: ship.design }).stats.navalSize
}

function refreshUpkeep({ state, empire }: UpkeepParams): void {
	const upkeep = RESOURCE_STOCK.zero()
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const allMult = Math.max(0, 1 + (mods["ship-upkeep"] ?? 0))
	const alloyMult = Math.max(0, 1 + (mods["ship-upkeep:alloys"] ?? 0))
	const energyMult = Math.max(0, 1 + (mods["ship-upkeep:energy"] ?? 0))
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire) continue
		for (const ship of fleet.ships) {
			if (ship.federation !== NO_FEDERATION) continue // M51f federation ships cost no upkeep (federations_l_english.yml federation fleet text)
			const row = upkeepOf({ state, empire, ship })
			upkeep.energy += row.energy * allMult * (isCivilian(ship.kind) ? 1 : energyMult)
			upkeep.alloys += row.alloys * allMult * alloyMult
			upkeep.food += row.food * allMult
			upkeep["entropy-crystals"] += row.entropy * allMult
		}
	}
	state.stockpiles[empire]!.shipUpkeep = upkeep
}

function reform({ state, empire, ship, kind, design }: ReformParams): void {
	const row = spec({ state, empire, kind, design })
	const fraction = { shield: ship.layers.shield / (ship.max.shield || 1), armor: ship.layers.armor / (ship.max.armor || 1), hull: ship.layers.hull / ship.max.hull }
	ship.kind = kind
	ship.design = row.design
	ship.max = row.max
	ship.layers = { shield: row.max.shield * fraction.shield, armor: row.max.armor * fraction.armor, hull: row.max.hull * fraction.hull }
	ship.regen = row.regen
	ship.craft = craftOf({ state, empire, design: row.design })
	ship.growth = 0
} // M35 a bio ship grows into its next stage in place, keeping its id, rank and the share of its layers it had left

function fullLayers(ship: Ship): boolean {
	return ship.layers.shield >= ship.max.shield && ship.layers.armor >= ship.max.armor && ship.layers.hull >= ship.max.hull
}

export const SHIPS = {
	NO_DESIGN,
	LOCKED_DESIGN,
	CIVILIAN,
	NO_FEDERATION,
	isCivilian,
	buildable,
	currentDesign,
	spec,
	create,
	speed,
	speedFactors,
	upkeepOf,
	navalSize,
	refreshUpkeep,
	reform, // M35
	fullLayers,
}
