import type { Army } from "@/model/starreach/armies/types"
import type {
	ArmyModsParams,
	BuildableParams,
	CountParams,
	CreateArmyParams,
	DestroyParams,
	KindModsParams,
	KindParams,
	PickParams,
	SourceParams,
} from "@/model/starreach/armies/roster/types"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CONDITIONS } from "@/model/starreach/conditions"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { ArmyKind, ArmyTypeRow } from "@/model/starreach/tables/types"

const CONSTANTS = TABLES.armies().constants[0]
const ROWS = new Map(TABLES.armies().armyTypes.map((row) => [row.id, row]))
const ASSAULT_KINDS: readonly ArmyKind[] = TABLES.armies().armyTypes.filter((entry) => !entry.defensive).map((entry) => entry.id)
const ROBOTS_OUTLAWED = "robots-outlawed"
const PSIONIC_TRAIT = "psionic"
const MACHINE_ARCHETYPE = "machine"
const NO_COLONY = -1
const NO_SHIP = -1

function mods({ state, empire, cache }: ArmyModsParams): ModifierSet {
	const known = cache.get(empire)
	if (known !== undefined) return known
	const set = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	cache.set(empire, set)
	return set
}

function row({ kind }: KindParams): ArmyTypeRow {
	return ROWS.get(kind)!
}

function maxHealth({ kind, mods }: KindModsParams): number {
	return CONSTANTS.baseHealth * row({ kind }).health * Math.max(0, 1 + (mods["army-health"] ?? 0))
}

function maxMorale({ kind, mods }: KindModsParams): number {
	return CONSTANTS.baseMorale * row({ kind }).morale * Math.max(0, 1 + (mods["army-morale"] ?? 0))
}

function damageMult({ kind, mods }: KindModsParams): number {
	const stance = row({ kind }).defensive ? (mods["army-damage:defense"] ?? 0) : (mods["army-damage:attack"] ?? 0)
	return row({ kind }).damage * Math.max(0, 1 + (mods["army-damage"] ?? 0) + stance)
}

function meanDamage({ kind, mods }: KindModsParams): number {
	return ((CONSTANTS.baseDamageMin + CONSTANTS.baseDamageMax) / 2) * damageMult({ kind, mods })
}

function costMult({ state, empire }: CountParams): number {
	return Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["army-cost"] ?? 0))
}

function refreshUpkeep({ state, empire }: CountParams): void {
	const stock = state.stockpiles[empire]
	if (stock === undefined) return
	const upkeep = RESOURCE_STOCK.zero()
	for (const army of state.armies.armies) {
		if (army.empire === empire && !row({ kind: army.kind }).defensive) upkeep.energy += row({ kind: army.kind }).upkeep.energy ?? 0
	}
	stock.armyUpkeep = upkeep
}

function sourced({ state, empire, source }: SourceParams): boolean {
	if (source === "none") return true
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups) {
			if (group.count <= 0) continue
			const species = state.species[group.speciesId]!
			const machine = species.archetype === MACHINE_ARCHETYPE
			if (source === "slave" && group.stratum === "slave") return true
			if (source === "free" && !machine && group.stratum !== "undesirable") return true
			if (source === "robot" && machine) return !(state.policies[empire]?.flags.includes(ROBOTS_OUTLAWED) ?? false)
			if (source === "psionic" && !machine && species.traits.includes(PSIONIC_TRAIT)) return true
		}
	}
	return false
}

function buildable({ state, empire, kind }: BuildableParams): boolean {
	const entry = row({ kind })
	if (entry.defensive || !PREREQUISITES.met({ state, empire, techs: entry.prerequisites })) return false
	return CONDITIONS.evaluate({ predicate: entry.available, context: OFFERS.context({ state, empire }) }) && sourced({ state, empire, source: entry.popSource })
}

function pick({ state, empire }: PickParams): ArmyKind | undefined {
	const context = OFFERS.context({ state, empire })
	const options = ASSAULT_KINDS.filter((kind) => buildable({ state, empire, kind }))
		.map((kind) => ({ v: kind, w: CONDITIONS.weight({ weight: row({ kind }).weight, context }) }))
		.filter((option) => option.w > 0)
	return options.length === 0 ? undefined : STATE.rng({ state }).weightedChoice(options)
}

function create({ state, empire, kind, place, colony, ship, landingLeft, mods }: CreateArmyParams): Army {
	const army: Army = {
		id: state.armies.nextArmy,
		empire,
		kind,
		health: maxHealth({ kind, mods }),
		morale: maxMorale({ kind, mods }),
		place,
		colony,
		ship,
		landingLeft,
	}
	state.armies.nextArmy += 1
	state.armies.armies.push(army)
	SHROUD_OBJECTIVES.count({ state, empire: empire, objective: "build-army", amount: 1 })
	const ledger = state.armies.ledger[empire]
	if (row({ kind }).defensive) return army
	if (ledger !== undefined) ledger.assaultPeak = Math.max(ledger.assaultPeak, assaultCount({ state, empire }))
	refreshUpkeep({ state, empire })
	return army
}

function assaultCount({ state, empire }: CountParams): number {
	let count = 0
	for (const army of state.armies.armies) {
		if (army.empire === empire && !row({ kind: army.kind }).defensive) count += 1
	}
	return count
}

function destroy({ state, armies }: DestroyParams): void {
	if (armies.length === 0) return
	const gone = new Set(armies.map((army) => army.id))
	for (const army of armies) {
		const ledger = state.armies.ledger[army.empire]
		if (ledger === undefined) continue
		if (row({ kind: army.kind }).defensive) ledger.defenseLost += 1
		else ledger.assaultLost += row({ kind: army.kind }).warExhaustion
	}
	state.armies.armies = state.armies.armies.filter((army) => !gone.has(army.id))
	for (const empire of new Set(armies.filter((army) => !row({ kind: army.kind }).defensive).map((army) => army.empire))) refreshUpkeep({ state, empire })
}

export const ROSTER = { NO_COLONY, NO_SHIP, mods, row, buildable, pick, sourced, maxHealth, maxMorale, damageMult, meanDamage, create, assaultCount, costMult, refreshUpkeep, destroy }
