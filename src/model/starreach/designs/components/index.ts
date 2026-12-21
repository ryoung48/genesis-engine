import type { LayerMultipliers } from "@/model/starreach/designs/layers/types"
import { BIO_SET } from "@/model/starreach/bio-ships/set" // M35
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { Available, BestWeaponParams, FitsParams, HullOpenParams, CostSupplyParams, CraftDamageParams, CraftMultipliersParams, EmpireRef, IdParams, WeaponDamageParams } from "@/model/starreach/designs/components/types"
import { TABLES } from "@/model/starreach/tables"
import type { ComputerRow, CraftRow, HullId, HullRow, SectionRow, UtilityRow, WeaponRow } from "@/model/starreach/tables/types"

const TICKS_PER_DAY = 10
const TABLE = TABLES.ships()
const HULLS = new Map<string, HullRow>(TABLE.hulls.map((row) => [row.id, row]))
const SECTIONS = new Map<string, SectionRow>(TABLE.sections.map((row) => [row.id, row]))
const WEAPONS = new Map<string, WeaponRow>(TABLE.weapons.map((row) => [row.id, row]))
const UTILITIES = new Map<string, UtilityRow>(TABLE.utilities.map((row) => [row.id, row]))
const COMPUTERS = new Map<string, ComputerRow>(TABLE.computers.map((row) => [row.id, row]))
const CRAFT = new Map<string, CraftRow>(TABLE.craft.map((row) => [row.id, row]))

const BIO = TABLES.bioShips() // M36 the bio ship set's own components replace the standard rows withheld from bio countries
for (const row of BIO.weapons) WEAPONS.set(row.id, row)
for (const row of BIO.craft) CRAFT.set(row.id, row)
for (const row of BIO.utilities) UTILITIES.set(row.id, row)
for (const row of BIO.computers) COMPUTERS.set(row.id, row)
const WITHHELD = new Set<string>(BIO.withheld.map((row) => row.id))
const RESTRICTED = new Map<string, Set<HullId>>(BIO.restrictions.map((row) => [row.id, new Set(row.hulls)]))

const ARCHIVE = TABLES.archive() // M39 creature mutation components are looked up like any weapon but never offered to ship layouts
for (const row of ARCHIVE.mutationWeapons) WEAPONS.set(row.id, row)
for (const row of ARCHIVE.mutationCraft) CRAFT.set(row.id, row)

const ACTORS = TABLES.actors() // M55 the components and sections of imported actor designs are looked up like any other but never offered to ship layouts
for (const row of ACTORS.designWeapons) WEAPONS.set(row.id, row)
for (const row of ACTORS.designUtilities) UTILITIES.set(row.id, row)
for (const row of ACTORS.designSections) SECTIONS.set(row.id, row)

const INDEX = new Map<string, number>(
	[...TABLE.hulls, ...TABLE.sections, ...TABLE.weapons, ...TABLE.craft, ...TABLE.utilities, ...TABLE.computers, ...BIO.weapons, ...BIO.craft, ...BIO.utilities, ...BIO.computers].map((row, index) => [row.id, index + 1]),
)
const EMBER = TABLE.hulls.filter((row) => row.family === "ember")
const STRATEGIC = [...TABLE.sections, ...TABLE.weapons, ...TABLE.craft, ...TABLE.utilities, ...TABLE.computers, ...BIO.weapons, ...BIO.craft, ...BIO.utilities, ...BIO.computers].filter((row) => Object.keys(row.cost).some((resource) => resource !== "alloys"))

function hull({ id }: IdParams): HullRow {
	return HULLS.get(id)!
}

function section({ id }: IdParams): SectionRow {
	return SECTIONS.get(id)!
}

function weapon({ id }: IdParams): WeaponRow {
	return WEAPONS.get(id)!
}

function craft({ id }: IdParams): CraftRow {
	return CRAFT.get(id)!
}

function utility({ id }: IdParams): UtilityRow {
	return UTILITIES.get(id)!
}

function computer({ id }: IdParams): ComputerRow {
	return COMPUTERS.get(id)!
}

function supplied({ state, empire, cost }: CostSupplyParams): boolean {
	const stock = state.stockpiles[empire]
	for (const [resource, amount] of Object.entries(cost)) {
		if (resource === "alloys" || resource === "food") continue // M35 bio ships are paid in food, a basic resource
		const key = resource as ResourceId
		if ((stock?.resources[key] ?? 0) < amount && (stock?.net[key] ?? 0) <= 0) return false
	}
	return true
}

function opened({ state, empire, row }: HullOpenParams): boolean {
	return row.family !== "ember" || CONDITIONS.evaluate({ predicate: row.potential, context: CONDITIONS.empire({ flags: FLAGS.of({ state, empire }) }) })
} // M43g the ember hulls of the crisis empire (28_infernals_ships.txt:41, :143 potential_country)

function available({ state, empire }: EmpireRef): Available {
	const usable = (row: { prerequisites: string[]; cost?: Record<string, number> }) =>
		PREREQUISITES.met({ state, empire, techs: row.prerequisites }) &&
		(row.cost === undefined || supplied({ state, empire, cost: row.cost }))
	const bio = BIO_SET.uses({ state, empire }) // M35 an empire builds only its own ship set's hulls
	const set = <Row extends { id: string }>(standard: Row[], own: Row[]): Row[] => (bio ? [...standard.filter((row) => !WITHHELD.has(row.id)), ...own] : standard)
	return {
		hulls: TABLE.hulls.filter((row) => (row.family === "bio") === bio && opened({ state, empire, row }) && usable(row)),
		sections: TABLE.sections.filter((row) => (HULLS.get(row.hull)!.family === "bio") === bio && opened({ state, empire, row: HULLS.get(row.hull)! }) && usable(row)),
		weapons: set(TABLE.weapons, BIO.weapons).filter(usable),
		craft: set(TABLE.craft, BIO.craft).filter(usable),
		utilities: set(TABLE.utilities, BIO.utilities).filter(usable),
		computers: set(TABLE.computers, BIO.computers).filter(usable),
	}
}

function fits({ id, hull }: FitsParams): boolean {
	const limit = RESTRICTED.get(id)
	return limit === undefined || limit.has(hull)
}

function signature(found: Available): number {
	let total = 0
	for (const row of found.hulls) total += INDEX.get(row.id)!
	for (const row of found.sections) total += INDEX.get(row.id)!
	for (const row of found.weapons) total += INDEX.get(row.id)!
	for (const row of found.craft) total += INDEX.get(row.id)!
	for (const row of found.utilities) total += INDEX.get(row.id)!
	for (const row of found.computers) total += INDEX.get(row.id)!
	return total
}

function supplySignature({ state, empire }: EmpireRef): number {
	let total = 0
	for (const row of EMBER) if (opened({ state, empire, row })) total += INDEX.get(row.id)!
	for (const row of STRATEGIC) if (supplied({ state, empire, cost: row.cost })) total += INDEX.get(row.id)!
	return total
}

function averageDamage({ weapon: row }: WeaponDamageParams): number {
	return (row.minDamage + row.maxDamage) / 2
}

function damagePerTick({ weapon: row }: WeaponDamageParams): number {
	return averageDamage({ weapon: row }) / row.cooldown
}

function craftDamagePerTick({ craft: row }: CraftDamageParams): number {
	return (row.count * (row.minDamage + row.maxDamage)) / 2 / (row.cooldown * TICKS_PER_DAY)
}

function craftMultipliers({ craft: row }: CraftMultipliersParams): LayerMultipliers {
	return { hullDamage: 1, shieldDamage: 1, shieldPenetration: row.shieldPenetration, armorDamage: row.armorDamage, armorPenetration: 0 }
}

function damagePerCost({ weapon: row }: WeaponDamageParams): number {
	return damagePerTick({ weapon: row }) / row.cost.alloys!
}

function bestWeapon({ weapons, line, size }: BestWeaponParams): WeaponRow | undefined { // M37b moved from starbases/defense so arkships and stations share it
	let chosen: WeaponRow | undefined
	for (const row of weapons) {
		if (row.line !== line || row.size !== size) continue
		if (chosen === undefined || row.tier > chosen.tier) chosen = row
	}
	return chosen
}

export const COMPONENTS = {
	TICKS_PER_DAY,
	bestWeapon,
	hulls: TABLE.hulls,
	hull,
	section,
	weapon,
	craft,
	utility,
	computer,
	available,
	fits,
	signature,
	supplySignature,
	averageDamage,
	damagePerTick,
	craftDamagePerTick,
	craftMultipliers,
	damagePerCost,
}
