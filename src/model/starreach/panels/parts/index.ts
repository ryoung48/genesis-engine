import { TEXT } from "@/model/shared/text"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import { CELLS } from "@/model/starreach/panels/cells"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { TABLES } from "@/model/starreach/tables"
import type { DesignParts, FieldParams, FieldRow, Part, PartEntry, PartGroup, PartLine } from "./types"

const UTILITY_VALUES: Record<string, FieldRow> = {
	armor: { field: "value", label: "Armor", unit: "plain" },
	shield: { field: "value", label: "Shields", unit: "plain" },
	thruster: { field: "value", label: "Sublight speed", unit: "bonus" },
	sensor: { field: "value", label: "Tracking", unit: "bonus" },
	"reactor-booster": { field: "value", label: "Reactor output", unit: "bonus" },
	cloak: { field: "value", label: "Cloaking strength", unit: "plain" },
}
const UTILITY_FIELDS: FieldRow[] = [
	{ field: "regen", label: "Shield regeneration per day", unit: "plain" },
	{ field: "hullAdd", label: "Hull", unit: "plain" },
	{ field: "evasion", label: "Evasion", unit: "bonus" },
	{ field: "evasionMult", label: "Evasion multiplier", unit: "bonus" },
	{ field: "speed", label: "Sublight speed", unit: "bonus" },
	{ field: "accuracy", label: "Accuracy", unit: "bonus" },
	{ field: "tracking", label: "Tracking", unit: "bonus" },
	{ field: "fireRate", label: "Fire rate", unit: "bonus" },
	{ field: "rangeMult", label: "Weapon range", unit: "bonus" },
	{ field: "engagementMult", label: "Engagement range", unit: "bonus" },
	{ field: "hardening", label: "Hardening", unit: "bonus" },
	{ field: "hullRegen", label: "Hull regeneration", unit: "bonus" },
	{ field: "armorRegen", label: "Armor regeneration", unit: "bonus" },
	{ field: "armorRegenFlat", label: "Armor regeneration per day", unit: "plain" },
	{ field: "shieldMult", label: "Shields", unit: "bonus" },
	{ field: "jumpRange", label: "Jump range", unit: "bonus" },
	{ field: "mandibleDamage", label: "Mandible damage", unit: "bonus" },
	{ field: "armorDamage", label: "Armor damage", unit: "bonus" },
	{ field: "craftCooldown", label: "Strike craft cooldown", unit: "bonus" },
	{ field: "growth", label: "Growth per month", unit: "plain" },
	{ field: "growthAura", label: "Growth aura per month", unit: "plain" },
	{ field: "upkeepFood", label: "Food upkeep", unit: "plain" },
]
const COMPUTER_FIELDS: FieldRow[] = [
	{ field: "fireRate", label: "Fire rate", unit: "bonus" },
	{ field: "accuracy", label: "Accuracy", unit: "bonus" },
	{ field: "tracking", label: "Tracking", unit: "bonus" },
	{ field: "evasionMult", label: "Evasion multiplier", unit: "bonus" },
	{ field: "speed", label: "Sublight speed", unit: "bonus" },
	{ field: "rangeMult", label: "Weapon range", unit: "bonus" },
	{ field: "engagementMult", label: "Engagement range", unit: "bonus" },
	{ field: "explosiveDamage", label: "Explosive damage", unit: "bonus" },
	{ field: "starbaseDamage", label: "Damage to starbases", unit: "bonus" },
]

function percent(value: number): string {
	return CELLS.number(100 * value) + "%"
}

function bonus(value: number): string {
	return CELLS.signed(100 * value) + "%"
}

function lines(entries: PartEntry[]): PartLine[] {
	return entries.flatMap((entry) => (entry ? [{ label: entry[0], value: entry[1] }] : []))
}

function amounts(record: Record<string, number>): string {
	return Object.entries(record)
		.filter(([, amount]) => amount !== 0)
		.map(([resource, amount]) => CELLS.number(amount) + " " + CELLS.resource(resource))
		.join(", ")
}

function fields({ row, fields: rows }: FieldParams): PartEntry[] {
	const values = row as Record<string, unknown>
	return rows.map(({ field, label, unit }) => {
		const value = values[field]
		if (typeof value !== "number" || value === 0) return false
		return [label, unit === "bonus" ? bonus(value) : CELLS.signed(value)] as const
	})
}

function cost(record: Record<string, number>): PartEntry {
	const text = amounts(record)
	return text !== "" && (["Cost", text] as const)
}

function weapon({ component, count }: PartGroup): Part {
	const row = COMPONENTS.weapon({ id: component })
	return {
		id: component,
		name: TEXT.words(component),
		slot: TEXT.words(row.size) + " " + TEXT.words(row.damageType) + " weapon",
		count,
		modifiers: {},
		lines: lines([
			["Damage", CELLS.number(row.minDamage) + " to " + CELLS.number(row.maxDamage)],
			["Cooldown", CELLS.number(row.cooldown / COMPONENTS.TICKS_PER_DAY) + " days"],
			["Average damage per day", CELLS.number(COMPONENTS.damagePerTick({ weapon: row }) * COMPONENTS.TICKS_PER_DAY)],
			["Range", CELLS.number(row.range)],
			["Accuracy", percent(row.accuracy)],
			["Tracking", percent(row.tracking)],
			row.hullDamage !== 1 && ["Damage to hull", percent(row.hullDamage)],
			row.armorDamage !== 1 && ["Damage to armor", percent(row.armorDamage)],
			row.shieldDamage !== 1 && ["Damage to shields", percent(row.shieldDamage)],
			row.armorPenetration > 0 && ["Armor penetration", percent(row.armorPenetration)],
			row.shieldPenetration > 0 && ["Shield penetration", percent(row.shieldPenetration)],
			row.projectileHealth > 0 && ["Projectile health", CELLS.number(row.projectileHealth)],
			row.power !== 0 && ["Power", CELLS.signed(row.power)],
			cost(row.cost),
		]),
	}
}

function craft({ component, count }: PartGroup): Part {
	const row = COMPONENTS.craft({ id: component })
	return {
		id: component,
		name: TEXT.words(component),
		slot: "hangar",
		count,
		modifiers: {},
		lines: lines([
			["Craft per hangar", CELLS.number(row.count)],
			["Damage", CELLS.number(row.minDamage) + " to " + CELLS.number(row.maxDamage)],
			["Cooldown", CELLS.number(row.cooldown) + " days"],
			["Average damage per day", CELLS.number(COMPONENTS.craftDamagePerTick({ craft: row }) * COMPONENTS.TICKS_PER_DAY)],
			["Range", CELLS.number(row.range)],
			["Accuracy", percent(row.accuracy)],
			["Tracking", percent(row.tracking)],
			["Craft health", CELLS.number(row.health)],
			["Launch time", CELLS.number(row.launchTime) + " days"],
			row.armorDamage !== 1 && ["Damage to armor", percent(row.armorDamage)],
			row.shieldPenetration > 0 && ["Shield penetration", percent(row.shieldPenetration)],
			row.power !== 0 && ["Power", CELLS.signed(row.power)],
			cost(row.cost),
		]),
	}
}

function utility({ component, count }: PartGroup): Part {
	const row = COMPONENTS.utility({ id: component })
	const main = UTILITY_VALUES[row.kind]
	return {
		id: component,
		name: TEXT.words(component),
		slot: TEXT.words(row.kind),
		count,
		modifiers: {},
		lines: lines([
			...fields({ row, fields: main ? [main, ...UTILITY_FIELDS] : UTILITY_FIELDS }),
			row.power !== 0 && ["Power", CELLS.signed(row.power)],
			cost(row.cost),
		]),
	}
}

function computer({ component, count }: PartGroup): Part {
	const row = COMPONENTS.computer({ id: component })
	return {
		id: component,
		name: TEXT.words(component),
		slot: "combat computer",
		count,
		modifiers: {},
		lines: lines([
			["Behavior", TEXT.words(row.role) + (row.kites ? ", keeps its distance" : "")],
			["Holds at", row.range === "fixed" ? "range " + CELLS.number(row.rangeValue) : row.range + " weapon range"],
			...fields({ row, fields: COMPUTER_FIELDS }),
			row.power !== 0 && ["Power", CELLS.signed(row.power)],
			cost(row.cost),
		]),
	}
}

function ofDesign({ design }: DesignParts): Part[] {
	const counts = new Map<string, number>()
	for (const id of DESIGN_STATS.componentIds(design)) counts.set(id, (counts.get(id) ?? 0) + 1)
	return [
		...design.weapons.map(weapon),
		...design.craft.map(craft),
		computer({ component: design.computer, count: 1 }),
		...Array.from(counts, ([component, count]) => utility({ component, count })),
		...(design.aura === "" ? [] : [{ id: design.aura, name: TEXT.words(design.aura), slot: "aura", count: 1, lines: [], modifiers: {} }]),
	]
}

function module({ component, count }: PartGroup): Part {
	const row = STARBASE_CATALOG.module({ id: component })!
	return {
		id: component,
		name: TEXT.words(component),
		slot: "module",
		count,
		modifiers: TABLES.sumModifiers(row.systemModifiers),
		lines: lines([
			amounts(row.produces) !== "" && ["Produces", amounts(row.produces)],
			amounts(row.upkeep) !== "" && ["Upkeep", amounts(row.upkeep)],
			row.navalCap !== 0 && ["Naval capacity", CELLS.signed(row.navalCap)],
			row.hullMult !== 0 && ["Station hull", bonus(row.hullMult)],
			row.armorMult !== 0 && ["Station armor", bonus(row.armorMult)],
			row.weaponCount > 0 && row.weaponLine !== "" && ["Weapons", row.weaponCount + " " + TEXT.words(row.weaponSize) + " " + TEXT.words(row.weaponLine)],
			row.hangars > 0 && ["Hangars", CELLS.number(row.hangars)],
			row.shipyardCapacity > 0 && ["Shipyard capacity", CELLS.signed(row.shipyardCapacity)],
			["Build time", row.buildDays + " days"],
			cost(row.cost),
		]),
	}
}

function building({ component, count }: PartGroup): Part {
	const row = STARBASE_CATALOG.building({ id: component })!
	return {
		id: component,
		name: TEXT.words(component),
		slot: "building",
		count,
		modifiers: TABLES.sumModifiers([...row.countryModifiers, ...row.systemModifiers]),
		lines: lines([
			amounts(row.produces) !== "" && ["Produces", amounts(row.produces)],
			amounts(row.upkeep) !== "" && ["Upkeep", amounts(row.upkeep)],
			row.platformCapacity !== 0 && ["Defense platform capacity", CELLS.signed(row.platformCapacity)],
			row.shipyardCapacity > 0 && ["Shipyard capacity", CELLS.signed(row.shipyardCapacity)],
			row.startingExperience > 0 && ["Starting ship experience", CELLS.signed(row.startingExperience)],
			row.orbitUpkeepMult !== 0 && ["Upkeep of docked ships", bonus(row.orbitUpkeepMult)],
			["Build time", row.buildDays + " days"],
			cost(row.cost),
		]),
	}
}

export const PARTS = { lines, amounts, percent, weapon, ofDesign, module, building }
