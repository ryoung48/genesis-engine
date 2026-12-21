import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGNER } from "@/model/starreach/designs"
import type { CostParams, DesignParams, PartParams, Parts, ScoreParams, SlotParams, StageRef, Totals } from "@/model/starreach/creatures/design/types"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { MutationRow, MutationType } from "@/model/starreach/tables/types"

const TABLE = TABLES.archive()
const C = TABLE.constants[0]
const BUFFS = new Map(TABLE.rarityBuffs.map((row) => [row.id, row]))
const WEAPONS = new Map(TABLE.mutationWeapons.map((row) => [row.id, row]))
const CRAFT = new Map(TABLE.mutationCraft.map((row) => [row.id, row]))
const UTILITIES = new Map(TABLE.mutationUtilities.map((row) => [row.id, row]))
const TYPES: MutationType[] = ["offensive", "defensive", "aux"]
const PERCENT = 100
const FLAT_STRENGTH = 1
const MULT_WEIGHT = 0.5

function slotSplit({ slots }: SlotParams): Record<MutationType, number> {
	const total = C.mutationPreferences.reduce((sum, weight) => sum + weight, 0)
	const exact = C.mutationPreferences.map((weight) => (slots * weight) / total)
	const counts = exact.map((value) => Math.floor(value))
	const order = exact.map((value, index) => ({ index, rest: value - counts[index]! })).sort((a, b) => b.rest - a.rest || a.index - b.index)
	for (let left = slots - counts.reduce((sum, count) => sum + count, 0), at = 0; left > 0; left--, at++) counts[order[at]!.index]! += 1
	return { offensive: counts[0]!, defensive: counts[1]!, aux: counts[2]! }
}

function part({ mutation, stage }: PartParams): string | undefined {
	return mutation.sizes[stage.mutationSize]
}

function kindOf({ id }: { id: string }): keyof Parts {
	return WEAPONS.has(id) ? "weapons" : CRAFT.has(id) ? "craft" : "utilities"
}

function score({ stage, mutation }: ScoreParams): number {
	const id = part({ mutation, stage })!
	const weapon = WEAPONS.get(id)
	if (weapon !== undefined) return COMPONENTS.damagePerTick({ weapon })
	const craft = CRAFT.get(id)
	if (craft !== undefined) return COMPONENTS.craftDamagePerTick({ craft })
	const effects = UTILITIES.get(id)!.effects
	const flat = (effects.armor ?? 0) + (effects.shield ?? 0) + (effects.hullAdd ?? 0) + (effects.shieldRegen ?? 0) * 10
	const mult = (effects.hullMult ?? 0) + (effects.armorMult ?? 0) + (effects.shieldMult ?? 0) + (effects.speedMult ?? 0) + (effects.evasionMult ?? 0) + (effects.fireRate ?? 0) + (effects.weaponDamage ?? 0)
	return FLAT_STRENGTH * flat + MULT_WEIGHT * stage.hp * mult
}

function unlocked({ state, empire, stage }: StageRef): MutationRow[] {
	const held = new Set(TABLE.mutations.filter((row) => PREREQUISITES.met({ state, empire, techs: row.prerequisites }) && part({ mutation: row, stage }) !== undefined).map((row) => row.id))
	return TABLE.mutations.filter((row) => held.has(row.id) && (row.upgradesTo === "" || !held.has(row.upgradesTo)))
}

function choose({ state, empire, stage }: StageRef): MutationRow[] {
	const slots = Math.floor(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["mutation-slots"] ?? 0)
	if (slots <= 0) return []
	const split = slotSplit({ slots })
	const open = unlocked({ state, empire, stage })
	const picks: MutationRow[] = []
	for (const type of TYPES) {
		const ranked = open.filter((row) => row.type === type).sort((a, b) => score({ stage, mutation: b }) - score({ stage, mutation: a }) || a.id.localeCompare(b.id))
		picks.push(...ranked.slice(0, split[type]))
	}
	return picks
}

function costOf({ stage, picks }: CostParams): Totals {
	const total: Totals = { ...stage.cost }
	const shares = Object.entries(stage.cost).filter(([resource]) => resource === "food" || resource === "minerals")
	const shared = shares.reduce((sum, [, amount]) => sum + amount, 0)
	for (const mutation of picks) {
		const id = part({ mutation, stage })!
		const row = WEAPONS.get(id) ?? CRAFT.get(id) ?? UTILITIES.get(id)!
		for (const [resource, amount] of shares) total[resource] = (total[resource] ?? 0) + (row.costBase * (amount / shared) * C.costScaling)
		for (const [resource, amount] of Object.entries(row.strategic)) total[resource] = (total[resource] ?? 0) + amount
	}
	return total
}

function partsOf({ stage, picks }: CostParams): Parts {
	const parts: Parts = { weapons: [], craft: [], utilities: [] }
	for (const mutation of picks) {
		const id = part({ mutation, stage })!
		parts[kindOf({ id })].push(id)
	}
	return parts
}

function designKey({ stage, rarity, picks }: Omit<DesignParams, "state" | "empire">): string {
	return `${stage.id}|${rarity}|${picks.map((row) => row.id).join(",")}`
}

function build({ state, empire, stage, rarity, picks }: DesignParams): number {
	const record = state.creatures.empires[empire]!
	const key = designKey({ stage, rarity, picks })
	const known = record.designs[key]
	if (known !== undefined) return known
	const buff = BUFFS.get(rarity)!
	const parts = partsOf({ stage, picks })
	const effects: Totals = {}
	let energy = stage.upkeep.energy ?? 0
	let food = stage.upkeep.food ?? 0
	for (const id of parts.utilities) for (const [name, value] of Object.entries(UTILITIES.get(id)!.effects)) effects[name] = (effects[name] ?? 0) + value
	const all = [...parts.weapons.map((id) => WEAPONS.get(id)!), ...parts.craft.map((id) => CRAFT.get(id)!), ...parts.utilities.map((id) => UTILITIES.get(id)!)]
	const shared = Object.entries(stage.cost).filter(([resource]) => resource === "food" || resource === "minerals").reduce((sum, [, amount]) => sum + amount, 0)
	for (const row of all) {
		energy += row.costBase * C.upkeepEnergyPerCost
		food += row.costBase * C.upkeepResourcePerCost * ((stage.cost.food ?? 0) / (shared || 1))
	}
	const weapons = [stage.natural, ...parts.weapons].map((component) => ({ component, count: 1 }))
	const rows = weapons.map((group) => WEAPONS.get(group.component)!)
	const craft = parts.craft.map((component) => ({ component, count: 1 }))
	const damage = rows.reduce((sum, weapon) => sum + COMPONENTS.damagePerTick({ weapon }), 0) + craft.reduce((sum, group) => sum + COMPONENTS.craftDamagePerTick({ craft: CRAFT.get(group.component)! }), 0)
	const guided = rows.filter((weapon) => weapon.projectileHealth > 0).reduce((sum, weapon) => sum + COMPONENTS.damagePerTick({ weapon }), 0)
	const design = DESIGNER.custom({
		state,
		empire,
		hull: stage.hull,
		weapons,
		craft,
		stats: {
			hull: (stage.hp + (effects.hullAdd ?? 0)) * (1 + buff.hullMult + (effects.hullMult ?? 0)),
			armor: (stage.armorAdd + (effects.armor ?? 0)) * (1 + buff.armorMult + (effects.armorMult ?? 0)),
			shield: (stage.shieldAdd + (effects.shield ?? 0)) * (1 + buff.shieldMult + (effects.shieldMult ?? 0)),
			shieldRegen: stage.shieldRegenAdd + (effects.shieldRegen ?? 0),
			evasion: Math.min(1, (stage.evasionAdd / PERCENT) * (1 + buff.evasionMult + (effects.evasionMult ?? 0))),
			speed: stage.speed * (1 + buff.speedMult + (effects.speedMult ?? 0)),
			navalSize: stage.navalSize,
			buildDays: stage.buildDays,
			damagePerTick: damage,
			pointDefensePerTick: 0,
			guidedPerTick: guided,
			cost: {},
			upkeepEnergy: energy,
			upkeepAlloys: 0,
			upkeepFood: food,
			upkeepEntropy: 0,
			fireRate: buff.weaponDamage + (effects.fireRate ?? 0) + (effects.weaponDamage ?? 0),
			accuracy: effects.accuracy ?? 0,
			armorHardening: buff.armorHardening + (effects.armorHardening ?? 0),
			shieldHardening: buff.shieldHardening + (effects.shieldHardening ?? 0),
			cloak: effects.cloak ?? 0,
			growth: 0,
			growthAura: 0,
			armorRegenFlat: 0,
			mandibleDamage: 0,
			armorDamage: 0,
			craftCooldown: 0,
			hullRegen: 0,
			armorRegen: 0,
			jump: false,
		},
	})
	record.designs[key] = design
	state.creatures.stats.designs += 1
	return design
}

export const CREATURE_DESIGN = { choose, costOf, build, slotSplit }
