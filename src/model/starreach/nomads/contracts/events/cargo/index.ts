import { FAVORS } from "@/model/starreach/diplomacy/community/favors"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { INTEL } from "@/model/starreach/espionage/intel"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NOMAD_EVENT_SHARED } from "@/model/starreach/nomads/contracts/events/shared"
import type { CargoEligibleParams, CargoRef, CargoTable, IncomeRef, StockRef } from "@/model/starreach/nomads/contracts/events/cargo/types"
import type { CargoEventId, ContractEventParams } from "@/model/starreach/nomads/contracts/events/types"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { ContractKind } from "@/model/starreach/nomads/types"
import { POPS } from "@/model/starreach/pops"
import { STATE } from "@/model/starreach/state"

const DELAY_DAYS = 10 // events/nomads_events_1.txt:16545-16555 country_event days = 10
const DELAY_RANDOM = 20 // random = 20
const RESOURCE_CONTRACTS: readonly ContractKind[] = ["harvest", "onboard-minerals", "onboard-energy", "onboard-food", "clear-blockers"] // category = resource_contract: HarvestResource.txt:2, OnboardResourceContract.txt:2, 02_contracts.txt:1949
const EVENT_ORDER: CargoEventId[] = ["nomads.6025", "nomads.6030", "nomads.6035", "nomads.6040", "nomads.6045", "nomads.6050"] // nomads_events_1.txt:16544-16556 random_list, weight 1 each
const COST_BIO = 500 // nomads.6025.a
const COST_KITTEN = 100 // nomads.6030.a
const COST_EXPLOSION_GAS = 500 // nomads.6040.a
const COST_EXPLOSION_FIX = 200 // nomads.6040.b
const COST_LEADER = 500 // nomads.6045.a
const COST_STOWAWAYS = 500 // nomads.6050.c
const FAVOR = 1 // nomads.6035.a add_favors value
const INTEL_MACHINE = 70 // nomads.6035.b
const INTEL_STOWAWAY = 30 // nomads.6050.b
const CRYSTALS = 100 // nomads.6035.c add_resource rare_crystals
const GAS = 100 // nomads.6040.a add_resource exotic_gases
const XP_FALLBACK = 500 // nomads.6030.b add_experience
const POP_SIZE = 50 // nomads.6050.c create_pop_group size = 50; one pop in the model is one raw game pop
const PET_TRAIT = "emotional-support-pet" // leader_trait_emotional_support_pet
const EAGER_TRAIT = "eager" // leader_trait_eager
const BARRED_ETHICS = ["xenophobe", "fanatic-xenophobe", "martial", "fanatic-martial"] // nomads.6050 trigger is_xenophobe, is_militarist
const BARRED_CIVICS = ["hive-devouring-swarm", "barbaric-despoilers", "fanatic-purifiers", "machine-terminator", "scorched-earth", "hive-scorched-earth"] // nomads.6050 trigger civics and is_homicidal (scripted_triggers/00_scripted_triggers.txt:2388)
const BARRED_PERK = "nihilistic-acquisition" // ap_nihilistic_acquisition
const SLAVERY = "slavery-allowed" // has_policy_flag slavery_allowed

function holdsResourceContract({ state, empire }: Pick<CargoRef, "state" | "empire">): boolean {
	return state.actors.nomads.contracts.some((contract) => contract.carrier >= 0 && NOMAD_CONTRACT_SHARED.operatorOf({ state, contract }) === empire && RESOURCE_CONTRACTS.includes(contract.kind))
}

function eligible({ state, arkship }: CargoEligibleParams): boolean {
	const empire = arkship.empire
	return state.governments[empire]!.nomadic && !EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! }) && holdsResourceContract({ state, empire })
}

function schedule({ state, empire, issuer }: CargoRef): void {
	const id = NOMAD_EVENT_SHARED.pick({ state, rows: EVENT_ORDER })!
	state.actors.nomads.events.cargo.push({ empire, id, day: NOMAD_EVENT_SHARED.dueDay({ state, days: DELAY_DAYS, random: DELAY_RANDOM }), issuer })
}

function run({ state, contract, arkship, cancel }: ContractEventParams): void {
	const empire = arkship.empire
	const held = state.actors.nomads.contracts.filter((entry) => entry.issuer === contract.issuer && NOMAD_CONTRACT_SHARED.operatorOf({ state, contract: entry }) === empire)
	const ongoing = NOMAD_EVENT_SHARED.pick({ state, rows: held }) ?? contract
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: true,
				run: () => {
					NOMAD_EVENT_SHARED.opinion({ state, contract, arkship, kind: "negative" })
					NOMAD_EVENT_SHARED.income({ state, arkship, resource: "unity", tier: "tier1unity" })
					cancel({ state, contract: ongoing, refund: false })
				},
			},
			{ available: true, run: () => schedule({ state, empire, issuer: contract.issuer }) },
		],
	})
}

function issuerOpinion({ state, empire, issuer }: CargoRef, modifier: "unexpected-cargo-positive" | "unexpected-cargo-negative"): void {
	OPINION.add({ state, holder: issuer, target: empire, modifier })
}

function income({ state, empire, resource, tier }: IncomeRef): void {
	NOMAD_CONTRACT_SHARED.monthlyIncome({ state, empire, resource, ...NOMAD_EVENT_SHARED.TIERS[tier] })
}

function credit({ state, empire, resource, amount }: StockRef): void {
	;(state.stockpiles[empire]!.resources as Record<string, number>)[resource]! += amount
}

function critters(ref: CargoRef): void {
	const { state, empire } = ref
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: COST_BIO }),
				run: () => {
					income({ ...ref, resource: "physics", tier: "tier2research" })
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: COST_BIO })
				},
			},
			{ available: true, run: () => income({ ...ref, resource: "unity", tier: "tier1unity" }) },
		],
	})
}

function kitten(ref: CargoRef): void {
	const { state, empire } = ref
	const owner = NOMAD_EVENT_SHARED.pick({ state, rows: state.leaders[empire]?.roster.filter((leader) => !leader.isRuler) ?? [] })
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: COST_KITTEN }),
				run: () => {
					income({ ...ref, resource: "society", tier: "tier1research" })
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: COST_KITTEN })
				},
			},
			{
				available: true,
				run: () => {
					if (owner === undefined) return
					if (!owner.traits.includes(PET_TRAIT)) PROGRESSION.adopt({ leader: owner, trait: PET_TRAIT })
					else if (!owner.traits.includes(EAGER_TRAIT)) PROGRESSION.adopt({ leader: owner, trait: EAGER_TRAIT })
					else LEADERS.award({ state, empire, leader: owner, amount: XP_FALLBACK })
					MODIFIERS.invalidate()
				},
			},
		],
	})
}

function mechanoid(ref: CargoRef): void {
	const { state, empire, issuer } = ref
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: true,
				run: () => {
					issuerOpinion(ref, "unexpected-cargo-positive")
					FAVORS.add({ state, holder: empire, from: issuer, amount: FAVOR })
				},
			},
			{ available: true, run: () => INTEL.add({ state, holder: issuer, target: empire, amount: INTEL_MACHINE }) },
			{
				available: true,
				run: () => {
					income({ ...ref, resource: "engineering", tier: "tier1research" })
					credit({ state, empire, resource: "lattice-crystals", amount: CRYSTALS })
				},
			},
		],
	})
}

function explosions(ref: CargoRef): void {
	const { state, empire } = ref
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: COST_EXPLOSION_GAS }),
				run: () => {
					credit({ state, empire, resource: "nebular-gas", amount: GAS })
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: COST_EXPLOSION_GAS })
				},
			},
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: COST_EXPLOSION_FIX }),
				run: () => {
					issuerOpinion(ref, "unexpected-cargo-negative")
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: COST_EXPLOSION_FIX })
					income({ ...ref, resource: "engineering", tier: "tier1research" })
				},
			},
		],
	})
}

function stranger(ref: CargoRef): void {
	const { state, empire } = ref
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "trade", amount: COST_LEADER }),
				run: () => {
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "trade", amount: COST_LEADER })
					POOL.enlist({ state, empire, candidate: POOL.draw({ state, empire, class: "commander", rng: STATE.rng({ state }) }), isHeir: false })
					LEADERS.refreshUpkeep({ state, empire })
					MODIFIERS.invalidate()
				},
			},
			{ available: true, run: () => income({ ...ref, resource: "alloys", tier: "tier2material" }) },
			{ available: true, run: () => issuerOpinion(ref, "unexpected-cargo-positive") },
		],
	})
}

function stowaways(ref: CargoRef): void {
	const { state, empire, issuer } = ref
	const colony = NOMAD_EVENT_SHARED.pick({ state, rows: state.colonies.filter((entry) => entry.empire === empire) })
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{ available: true, run: () => issuerOpinion(ref, "unexpected-cargo-positive") },
			{ available: true, run: () => INTEL.add({ state, holder: empire, target: issuer, amount: INTEL_STOWAWAY }) },
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "consumer-goods", amount: COST_STOWAWAYS }),
				run: () => {
					if (colony !== undefined) POPS.addGroup({ state, colony: colony.id, speciesId: issuer, ethic: "", count: POP_SIZE })
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "consumer-goods", amount: COST_STOWAWAYS })
				},
			},
		],
	})
}

const TABLE: CargoTable = { "nomads.6025": critters, "nomads.6030": kitten, "nomads.6035": mechanoid, "nomads.6040": explosions, "nomads.6045": stranger, "nomads.6050": stowaways }

function issuerMachine({ state, issuer }: CargoRef): boolean {
	return state.empireTypes[issuer]!.kind === "machine" || state.species[issuer]?.speciesClass === "ROBOT"
}

function stowawaysAllowed({ state, empire }: CargoRef): boolean {
	const government = state.governments[empire]!
	const perks = state.traditions[empire]?.perks ?? []
	const flags = state.policies[empire]?.flags ?? []
	return !government.ethics.some((ethic) => BARRED_ETHICS.includes(ethic)) && !government.civics.some((civic) => BARRED_CIVICS.includes(civic)) && !perks.includes(BARRED_PERK) && !flags.includes(SLAVERY)
}

function allowed({ id, ref }: { id: CargoEventId; ref: CargoRef }): boolean {
	if (id === "nomads.6035") return issuerMachine(ref)
	if (id === "nomads.6050") return stowawaysAllowed(ref)
	return true
}

function due({ state }: Pick<CargoRef, "state">): void {
	const { events } = state.actors.nomads
	const waiting = events.cargo
	events.cargo = waiting.filter((entry) => entry.day > state.day)
	for (const entry of waiting) {
		const ref = { state, empire: entry.empire, issuer: entry.issuer }
		if (entry.day <= state.day && allowed({ id: entry.id, ref })) TABLE[entry.id](ref)
	}
}

export const NOMAD_CARGO_EVENTS = { eligible, run, due }
