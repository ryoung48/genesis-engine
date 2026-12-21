import { BODIES } from "@/model/starreach/generation/bodies"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_EFFECTS } from "@/model/starreach/nomads/effects"
import type { BodyRef, Reward, RewardParams, SizeParams, TargetParams } from "@/model/starreach/nomads/harvest/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const ROUND_TO = 5 // script_values/08_script_values_nomads.txt:737 round_to = 5
const ACTION_SPEED_MODIFIER = 0.2 // common/governments/civics/00_origins.txt:101 origin_default_nomads arkship_action_speed
const DEPOSITS = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
const UNHARVESTABLE = new Set(["ark", "removed", "habitat", "ring-segment"])
const PRIMARY_RESOURCE = new Map<string, string>([ // scripted_effects/nomads_effects.txt:4338-4480 arkship_harvest_primary_resources_from_planet_class_effect
	["ice-asteroid", "energy"],
	["asteroid", "minerals"],
	["barren", "minerals"],
	["barren-cold", "minerals"],
	["broken", "minerals"],
	["shattered", "minerals"],
	["shattered-2", "minerals"],
	["gas-giant", "nebular-gas"],
	["toxic", "nebular-gas"],
	["crystal-asteroid", "lattice-crystals"],
	["frozen", "lattice-crystals"],
	["molten", "volatile-particulates"],
	["gray-goo", "nanites"],
	["shrouded", "void-ore"],
])
const PRIMARY_CAP = 5 // script_values/08_script_values_nomads.txt:753 max = 5 on the class base value

function progression({ size, scaling }: SizeParams): number {
	return Math.round(((size * (size + 1)) / 2) * (C.harvestDurationMonths / C.harvestNormalization) * scaling / ROUND_TO) * ROUND_TO
}

function depositSizes({ state, body }: BodyRef): Reward {
	const sizes: Reward = {}
	for (const id of state.worlds.deposits.deposits[body] ?? []) {
		for (const [resource, amount] of Object.entries(DEPOSITS.get(id)?.produces ?? {})) sizes[resource] = (sizes[resource] ?? 0) + amount
	}
	return sizes
}

function blocked({ state, body }: BodyRef): boolean {
	return state.actors.nomads.blocked.some((entry) => entry.body === body && entry.until > state.day)
}

function harvestable({ state, body }: BodyRef): boolean {
	if (BODIES.isStar({ state, body }) || UNHARVESTABLE.has(state.worlds.bodies.classId[body]!) || blocked({ state, body })) return false
	return PRIMARY_RESOURCE.has(state.worlds.bodies.classId[body]!) || Object.keys(depositSizes({ state, body })).length > 0
}

function targets({ state, system }: TargetParams): number[] {
	return BODIES.ofSystem({ state, system }).filter((body) => harvestable({ state, body }))
}

function actionSpeed({ state, empire }: { state: BodyRef["state"]; empire: number }): number {
	return state.empireTypes[empire]!.origin === "default-nomads" ? 1 + ACTION_SPEED_MODIFIER : 1
}

function actionDays({ state, empire }: { state: BodyRef["state"]; empire: number }): number {
	return C.harvestRequiredProgress / actionSpeed({ state, empire })
}

function reward({ state, arkship, body }: RewardParams): Reward {
	const sizes = depositSizes({ state, body })
	const multiplier = NOMAD_EFFECTS.harvestMult({ arkship }) // M37b innate tier bonus, mining array and refinery
	const gained: Reward = {}
	for (const [resource, size] of Object.entries(sizes)) gained[resource] = progression({ size, scaling: C.harvestScaling }) * multiplier
	const primary = PRIMARY_RESOURCE.get(state.worlds.bodies.classId[body]!)
	if (primary !== undefined) {
		const total = Math.min(PRIMARY_CAP, Math.max(1, Object.values(sizes).reduce((sum, size) => sum + size, 0)))
		gained[primary] = (gained[primary] ?? 0) + progression({ size: total, scaling: C.harvestPlanetScaling }) * multiplier
	}
	return gained
}

function finish({ state, arkship, body }: RewardParams): Reward {
	const gained = reward({ state, arkship, body })
	const stock = state.stockpiles[arkship.empire]!.resources
	for (const [resource, amount] of Object.entries(gained)) stock[resource as keyof typeof stock] += amount
	state.actors.nomads.blocked.push({ body, until: state.day + C.harvestDurationMonths * C.harvestDurationFactor * (PROGRESSION.DAYS_PER_YEAR / 12) })
	state.actors.nomads.stats.harvests += 1
	return gained
}

export const NOMAD_HARVEST = { sizesOf: depositSizes, targets, actionDays, actionSpeed, reward, finish, harvestable }
