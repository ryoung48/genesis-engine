import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CREATURE_DESIGN } from "@/model/starreach/creatures/design"
import type { CritterRef, EmpireCreatures, EmpireRef, FindShipParams, FitParams, Fitted, FoundShip, HatchParams, NoteParams, PayParams, RegrowParams, SizeParams, StageIndexParams } from "@/model/starreach/creatures/types"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { VIVARIUM } from "@/model/starreach/vivarium"

const TABLE = TABLES.archive()
const C = TABLE.constants[0]
const BIO = TABLES.bioShips().critters[0]
const CREATURES = TABLE.creatures
const STAGES = new Map(CREATURES.flatMap((row) => row.stages.map((stage) => [stage.id, stage] as const)))
const CLONING_TECH = BIO.cloningTech
const MUTATIONS_TECH = "controlled-mutations"
const UNIQUE_GATE_TECH = "controlled-mutations-2"
const CATEGORY_OF_COUNTRY: [string, string][] = [["tiyanki", "tiyanki"], ["amoeba", "space_amoeba"], ["crystal", "crystalline_entity"], ["voidworms", "voidworm"], ["cutholoids", "cutholoid"]] // M39b
const CREATURE_NAVAL_SHARE = 0.25 // Deviation: the files give no cap for creatures beyond the naval capacity, so the AI keeps them to a quarter of it
const STOCK_RESERVE = 1.5 // Deviation: the AI hatches only with a one and a half times cost cushion (same stance as the shipyard reserve)

function empty(): EmpireCreatures {
	return { dna: {}, built: {}, unique: [], designs: {}, ships: [], nextHatch: 0 }
}

function seed({ state }: StepParams): void {
	state.creatures.empires = state.stockpiles.map(empty)
}

function addEmpire({ state }: StepParams): void {
	state.creatures.empires.push(empty())
}

function categoryOf({ country }: { country: string }): string | undefined {
	return CATEGORY_OF_COUNTRY.find(([prefix]) => country.startsWith(prefix))?.[1]
}

function stageIndex({ row, age }: StageIndexParams): number {
	const found = row.stages.findIndex((stage) => age >= stage.ageMin && (stage.ageMax === 0 || age < stage.ageMax))
	return found < 0 ? row.stages.length - 1 : found
}

function findShip({ state, id }: FindShipParams): FoundShip | undefined {
	for (const fleet of state.fleets.fleets) {
		const ship = fleet.ships.find((entry) => entry.id === id)
		if (ship !== undefined) return { ship, fleet: fleet.id }
	}
	return undefined
}

function stock({ state, empire }: EmpireRef): Record<string, number> {
	return state.stockpiles[empire]!.resources as Record<string, number>
}

function affordable({ state, empire, cost }: PayParams): boolean {
	const held = stock({ state, empire })
	return Object.entries(cost).every(([resource, amount]) => (held[resource] ?? 0) >= amount * STOCK_RESERVE)
}

function pay({ state, empire, cost }: PayParams): void {
	const held = stock({ state, empire })
	for (const [resource, amount] of Object.entries(cost)) held[resource] = (held[resource] ?? 0) - amount
}

function cull({ state, empire, index }: CritterRef): void {
	const critter = state.bio.critters[index]!
	const category = categoryOf({ country: critter.country })!
	const row = CREATURES.find((entry) => entry.category === category)!
	const record = state.creatures.empires[empire]!
	const rank = C.rarities.indexOf(critter.rarity)
	record.dna[category] = Math.max(record.dna[category] ?? -1, rank)
	const held = stock({ state, empire })
	for (const [resource, amount] of Object.entries(row.stages[0]!.culling)) held[resource] = (held[resource] ?? 0) + amount * C.rarityModifiers[rank]!
	state.bio.critters.splice(index, 1)
	state.creatures.stats.culled += 1
}

function cullable({ state, empire }: EmpireRef): number {
	const dna = state.creatures.empires[empire]!.dna
	const mine = state.bio.critters.map((critter, index) => ({ critter, index })).filter(({ critter }) => critter.empire === empire && categoryOf({ country: critter.country }) !== undefined)
	const fresh = mine.find(({ critter }) => dna[categoryOf({ country: critter.country })!] === undefined)
	if (fresh !== undefined) return fresh.index
	if (VIVARIUM.holds({ state, empire }) < VIVARIUM.capacity({ state, empire })) return -1
	const lowest = [...mine].sort((a, b) => C.rarities.indexOf(a.critter.rarity) - C.rarities.indexOf(b.critter.rarity) || a.critter.born - b.critter.born)[0]
	return lowest?.index ?? -1
}

function cullNext({ state, empire }: EmpireRef): void {
	const index = cullable({ state, empire })
	if (index >= 0) cull({ state, empire, index })
}

function creatureTotal({ state, empire }: EmpireRef): number {
	let total = 0
	for (const record of state.creatures.empires[empire]!.ships) total += STAGES.get(record.stage)!.navalSize
	return total
}

function roomFor({ state, empire, size }: SizeParams): boolean {
	return creatureTotal({ state, empire }) + size <= NAVAL.cap({ state, empire }) * CREATURE_NAVAL_SHARE && NAVAL.used({ state, empire }) + size <= NAVAL.cap({ state, empire })
}

function note({ state, empire, row, size }: NoteParams): void {
	const record = state.creatures.empires[empire]!
	record.built[row.category] = (record.built[row.category] ?? 0) + size
	const tech = `unique-mutation-${row.category.replaceAll("_", "-")}`
	if (record.built[row.category]! < C.uniqueThreshold || record.unique.includes(row.category) || !PREREQUISITES.met({ state, empire, techs: [UNIQUE_GATE_TECH] })) return
	record.unique.push(row.category)
	state.techs[empire]!.push(tech)
	state.creatures.stats.uniqueUnlocks += 1
	MODIFIERS.invalidate()
}

function fitted({ state, empire, stage, rarity }: FitParams): Fitted {
	let picks = CREATURE_DESIGN.choose({ state, empire, stage })
	let cost = CREATURE_DESIGN.costOf({ stage, picks })
	while (picks.length > 0 && !affordable({ state, empire, cost })) {
		picks = picks.slice(0, -1)
		cost = CREATURE_DESIGN.costOf({ stage, picks })
	}
	return { design: CREATURE_DESIGN.build({ state, empire, stage, rarity, picks }), cost, mutations: picks.length }
}

function hatch({ state, empire, row, rarity }: HatchParams): boolean {
	const stage = row.stages[0]!
	const plan = fitted({ state, empire, stage, rarity })
	if (!affordable({ state, empire, cost: plan.cost }) || !roomFor({ state, empire, size: stage.navalSize })) return false
	pay({ state, empire, cost: plan.cost })
	const ship = SHIPS.create({ state, empire, kind: stage.hull, design: plan.design })
	FLEETS.spawn({ state, empire, system: state.galaxy.homes[empire]!, role: "military", ships: [ship] })
	SHIPS.refreshUpkeep({ state, empire })
	const record = state.creatures.empires[empire]!
	record.ships.push({ ship: ship.id, category: row.category, rarity, born: state.day, stage: stage.id })
	record.nextHatch = state.day + stage.buildDays
	state.creatures.stats.hatched += 1
	state.creatures.stats.mutationsFitted += plan.mutations
	note({ state, empire, row, size: stage.navalSize })
	return true
}

function hatchNext({ state, empire }: EmpireRef): void {
	const record = state.creatures.empires[empire]!
	if (state.day < record.nextHatch || !PREREQUISITES.met({ state, empire, techs: [CLONING_TECH] })) return
	const options = CREATURES.filter((row) => record.dna[row.category] !== undefined)
	const counts = new Map(options.map((row) => [row.category, record.ships.filter((entry) => entry.category === row.category).length]))
	const ordered = [...options].sort((a, b) => counts.get(a.category)! - counts.get(b.category)! || a.id.localeCompare(b.id))
	for (const row of ordered) if (hatch({ state, empire, row, rarity: C.rarities[record.dna[row.category]!]! })) return
}

function regrow({ state, empire, record, stage }: RegrowParams): void {
	const found = findShip({ state, id: record.ship })
	if (found === undefined) return
	const plan = fitted({ state, empire, stage, rarity: record.rarity })
	pay({ state, empire, cost: plan.cost })
	SHIPS.reform({ state, empire, ship: found.ship, kind: stage.hull, design: plan.design })
	record.stage = stage.id
	state.creatures.stats.grown += 1
	state.creatures.stats.mutationsFitted += plan.mutations
	note({ state, empire, row: CREATURES.find((entry) => entry.category === record.category)!, size: stage.navalSize })
}

function grow({ state, empire }: EmpireRef): void {
	const record = state.creatures.empires[empire]!
	const alive = new Set(state.fleets.fleets.filter((fleet) => fleet.empire === empire).flatMap((fleet) => fleet.ships.map((ship) => ship.id)))
	record.ships = record.ships.filter((entry) => alive.has(entry.ship))
	let changed = false
	for (const entry of record.ships) {
		const row = CREATURES.find((candidate) => candidate.category === entry.category)!
		const target = row.stages[stageIndex({ row, age: (state.day - entry.born) / C.daysPerYear })]!
		if (target.id === entry.stage) continue
		regrow({ state, empire, record: entry, stage: target })
		changed = true
	}
	if (changed) SHIPS.refreshUpkeep({ state, empire })
}

function monthly({ state }: StepParams): void {
	while (state.creatures.empires.length < state.stockpiles.length) state.creatures.empires.push(empty())
	for (let empire = 0; empire < state.creatures.empires.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || !PREREQUISITES.met({ state, empire, techs: [BIO.gravityTech] })) continue
		cullNext({ state, empire })
		hatchNext({ state, empire })
		grow({ state, empire })
	}
}

function hasMutations({ state, empire }: EmpireRef): boolean {
	return PREREQUISITES.met({ state, empire, techs: [MUTATIONS_TECH] })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [monthly],
	generationSteps: [seed],
}

export const CREATURE = { registration, addEmpire, hasMutations }
