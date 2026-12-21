import { ENCLAVE_FOUNDING } from "@/model/starreach/actors/enclaves/founding"
import { ENCLAVE_OFFERS } from "@/model/starreach/actors/enclaves/offers"
import { MERCENARIES } from "@/model/starreach/actors/enclaves/mercenaries"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { AppealParams, ChanceParams, EmpireParams, EnclaveParams, FactorParams, HireOption, TradeParams, TypeParams } from "@/model/starreach/ai/enclaves/types"
import { AI_WAR } from "@/model/starreach/ai/war"
import { COMMANDS } from "@/model/starreach/commands"
import { COMMAND_LIMIT } from "@/model/starreach/fleets/command-limit"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { GRAPH } from "@/model/shared/graph"
import { RNG } from "@/model/shared/random/rng"
import { TABLES } from "@/model/starreach/tables"
import type { EnclaveAiFactor, EnclaveOfferRow, EnclaveType, TraderEnclaveType } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const TABLE = TABLES.enclaves()
const C = TABLE.constants[0]
const F = TABLE.founding
const PERCENT = 100
const NO_ENCLAVE = -1
const DAYS_PER_MONTH = 30
const TRADERS: readonly TraderEnclaveType[] = ["xuracorp", "riggan", "muutagan"]
const STOCK_MONTHS = 12
const MILITARIST_ETHICS = ["martial", "fanatic-martial"]
const FANATIC_PACIFIST = "fanatic-peaceful"

function reachable({ state, empire, enclave }: EnclaveParams): boolean {
	return !state.wars.eliminated.includes(enclave) && RELATIONS.hasContact({ state, a: empire, b: enclave })
}

function enclavesOf({ state, empire, type }: TypeParams): number[] {
	return ACTOR_ROSTER.ofKind({ state, kind: "enclave" })
		.filter((record) => record.type === type && reachable({ state, empire, enclave: record.empire }))
		.map((record) => record.empire)
}

function affordable({ state, empire, enclave }: EnclaveParams): EnclaveOfferRow[] {
	const stock = state.stockpiles[empire]!.resources
	const type = ACTOR_ROSTER.recordOf({ state, empire: enclave })!.type as EnclaveType
	return ENCLAVE_OFFERS.available({ state, empire, enclave, type }).filter((row) => stock.energy >= C.canAffordFactor * ENCLAVE_OFFERS.cost({ state, empire, enclave, row }))
}

function buyOffer({ state, empire, enclave }: EnclaveParams): void {
	const best = affordable({ state, empire, enclave }).sort((a, b) => b.aiWeight - a.aiWeight || a.id.localeCompare(b.id))[0]
	if (best !== undefined) COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave, deal: { kind: "offer", offer: best.id } } })
}

function sustainable({ state, empire, row }: TradeParams): boolean {
	const stock = state.stockpiles[empire]!
	const flow = row.flows.find((entry) => entry.resource !== "energy")
	if (flow === undefined || stock.resources[flow.resource as keyof typeof stock.resources] >= STOCK_MONTHS * flow.perMonth) return false
	return stock.net.energy - ENCLAVE_OFFERS.committedDrain({ state, empire }) >= ENCLAVE_OFFERS.energyDrain({ row })
}

function buyTrade({ state, empire, enclave }: EnclaveParams): void {
	const best = affordable({ state, empire, enclave })
		.filter((row) => sustainable({ state, empire, row }))
		.sort((a, b) => b.aiWeight - a.aiWeight)[0]
	if (best !== undefined) COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave, deal: { kind: "offer", offer: best.id } } })
}

function matches({ state, empire, factor }: FactorParams): boolean {
	const government = state.governments[empire]!
	return factor.kind === "ethic" ? government.ethics.includes(factor.value) : government.authority === factor.value
}

function dealChance({ state, empire }: EmpireParams): number {
	const { ethics } = state.governments[empire]!
	const deal = F.aiDealFactors.filter((factor: EnclaveAiFactor) => matches({ state, empire, factor })).reduce((weight, factor) => weight * factor.factor, F.aiDealBase)
	const militarist = ethics.some((ethic) => MILITARIST_ETHICS.includes(ethic)) && !ethics.includes(FANATIC_PACIFIST)
	const noDeal = F.aiNoDealBase * (militarist ? F.aiNoDealMilitaristFactor : 1)
	return deal / (deal + noDeal)
}

function strongest({ state, empire }: EmpireParams): number {
	const fleets = state.fleets.fleets.filter((fleet) => fleet.empire === empire && fleet.role === "military" && ENCLAVE_FOUNDING.check({ state, empire, fleet }) === null)
	return fleets.sort((a, b) => COMMAND_LIMIT.used({ state, empire, ships: b.ships }) - COMMAND_LIMIT.used({ state, empire, ships: a.ships }) || a.id - b.id)[0]?.id ?? -1
}

function found({ state, empire }: EmpireParams): void {
	if (ENCLAVE_FOUNDING.capacity({ state, empire }) - ENCLAVE_FOUNDING.held({ state, empire }) < 1) return
	if (Math.floor(state.day / DAYS_PER_MONTH + empire) % C.foundingCheckMonths !== 0) return
	const fleet = strongest({ state, empire })
	if (fleet < 0) return
	const rng = RNG.createStringRng({ seed: `${state.seed}:enclave-found:${empire}:${state.day}` })
	if (rng.random() >= dealChance({ state, empire })) return
	COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave: NO_ENCLAVE, deal: { kind: "found", fleet } } })
}

function chance({ state, empire }: ChanceParams): number {
	if (WAR_RECORDS.warsOf({ state, empire }).length > 0) return C.chanceBase + C.chanceWar
	return C.chanceBase + (AI_WAR.preparing({ state, empire }) ? C.chancePreparing : 0)
}

function appeal({ state, empire, enclave, fleet, jumps }: AppealParams): number {
	const price = MERCENARIES.price({ state, empire, enclave, fleet })
	return C.powerScoreFactor * MERCENARIES.powerOf({ state, fleet }) + C.costScoreFactor * price + C.remotenessScoreFactor * jumps[state.galaxy.homes[enclave]!]!
}

function hireOptions({ state, empire }: EmpireParams): HireOption[] {
	const { galaxy } = state
	const jumps = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[empire]!], maxHops: Number.MAX_SAFE_INTEGER }).dist
	const options: HireOption[] = []
	for (const enclave of enclavesOf({ state, empire, type: "mercenary" })) {
		if (jumps[galaxy.homes[enclave]!]! < 0) continue
		if (MERCENARIES.delayed({ state, enclave })) continue
		for (const fleet of MERCENARIES.idle({ state, enclave })) {
			if (MERCENARIES.checkHire({ state, empire, enclave, fleet }) === null) options.push({ enclave, fleet, appeal: appeal({ state, empire, enclave, fleet, jumps }) })
		}
	}
	return options
}

function extendContracts({ state, empire }: EmpireParams): void {
	if (WAR_RECORDS.warsOf({ state, empire }).length === 0) return
	for (const contract of MERCENARIES.openContracts({ state, empire })) {
		if (MERCENARIES.checkExtend({ state, empire, contract }) === null) COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave: contract.enclave, deal: { kind: "extend", contract: contract.id } } })
	}
}

function hire({ state, empire }: EmpireParams): void {
	const options = hireOptions({ state, empire })
	if (options.length === 0) return
	const rng = RNG.createStringRng({ seed: `${state.seed}:enclave-hire:${empire}:${state.day}` })
	if (rng.random() * PERCENT >= chance({ state, empire })) return
	const best = options.sort((a, b) => b.appeal - a.appeal || a.fleet.id - b.fleet.id)[0]!
	COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave: best.enclave, deal: { kind: "hire", fleet: best.fleet.id } } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire)) continue
		for (const type of ["curator", "artisan", "salvager", "shroudwalker"] as const) for (const enclave of enclavesOf({ state, empire, type })) buyOffer({ state, empire, enclave })
		for (const type of TRADERS) for (const enclave of enclavesOf({ state, empire, type })) buyTrade({ state, empire, enclave })
		extendContracts({ state, empire })
		hire({ state, empire })
		found({ state, empire })
	}
}

export const AI_ENCLAVES = { step }
