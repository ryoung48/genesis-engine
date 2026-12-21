import { GRAPH } from "@/model/shared/graph"
import { COMBAT } from "@/model/starreach/combat"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { SightColonyRef, SightIssuerRef, SightSystemRef } from "@/model/starreach/nomads/contracts/kinds/sightseeing/types"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const KIND = "sightseeing"
const COST = 1000 // 02_contracts.txt:2863 contract_sightseeing_tour cost
const WEIGHT = 5 // events/nomads_events_1.txt:10926 random_list "Sightseeing Tour"
const UNHAPPY_FACTOR = 1.5 // :10939-10947 a non-authoritarian with a colony under happiness 0.5
const UNHAPPY_BELOW = 0.5
const OPEN_FACTOR = 2 // :10948-10955 is_egalitarian or is_xenophile
const MIN_JUMPS = 3 // :12437-12441 min_jumps, max_jumps
const MAX_JUMPS = 5
const EXOTIC_FACTOR = 10 // :12447-12454 black hole, neutron star or pulsar
const EXOTIC = ["black-hole", "neutron-star", "pulsar"] // sc_black_hole, sc_neutron_star, sc_pulsar
const TRADE = 1750 // 02_contracts.txt:2989 contract_scaling_reward_effect TRADE
const UNITY = 350 // RESOURCE_AMOUNT
const SUPPORT_DAYS = 720 // :2994 nomad_contract_sightseeing days = 720
const AUTHORITARIAN = ["authoritarian", "fanatic-authoritarian"] as const
const OPEN_ETHICS = ["egalitarian", "fanatic-egalitarian", "open", "fanatic-open"] as const
const PICKUP = 0
const OUTBOUND = 1
const HOME = 2

function toured({ state, colony }: SightColonyRef): boolean {
	return state.actors.nomads.colonySupports.some((entry) => entry.kind === KIND && entry.colony === colony && entry.until > state.day)
}

function systemOf({ state, colony }: SightColonyRef): number {
	return state.worlds.bodies.system[state.colonies[colony]!.body]!
}

function running({ state, issuer, system }: SightSystemRef): boolean {
	return state.actors.nomads.contracts.some((entry) => entry.kind === KIND && entry.issuer === issuer && entry.targets[0] === system)
}

function open({ state, issuer }: SightIssuerRef): number[] {
	return state.colonies.filter((colony) => colony.empire === issuer && colony.occupier < 0 && !toured({ state, colony: colony.id }) && !running({ state, issuer, system: systemOf({ state, colony: colony.id }) })).map((colony) => colony.id)
}

function weight({ state, issuer }: IssueParams): number {
	const colonies = state.colonies.filter((colony) => colony.empire === issuer && colony.occupier < 0)
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: KIND }) || colonies.every((colony) => toured({ state, colony: colony.id }))) return 0
	let result = WEIGHT
	const authoritarian = NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: AUTHORITARIAN })
	if (!authoritarian && colonies.some((colony) => colony.stability.happiness < UNHAPPY_BELOW)) result *= UNHAPPY_FACTOR
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: OPEN_ETHICS })) result *= OPEN_FACTOR
	return result
}

function issue({ state, issuer }: IssueParams): boolean {
	const colonies = open({ state, issuer })
	if (colonies.length === 0) return false
	const colony = STATE.rng({ state }).choice(colonies)
	const system = systemOf({ state, colony })
	const contract = NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: KIND, system, resource: "unity", days: C.contractTimeBase, body: -1 })
	contract.targets = [system]
	return true
}

function accepted({ state, contract }: AcceptParams): void {
	const found = state.colonies.filter((colony) => colony.empire === contract.issuer && systemOf({ state, colony: colony.id }) === contract.system && !toured({ state, colony: colony.id }))
	const pops = (id: number) => state.colonies[id]!.groups.reduce((sum, group) => sum + group.count, 0)
	contract.body = found.reduce((best, colony) => (best < 0 || pops(colony.id) > pops(best) ? colony.id : best), -1) // on_accept ordered_system_planet position 0 by pop_amount
}

function destinations({ state, contract, operator }: { state: IssueParams["state"]; contract: ContractRef["contract"]; operator: number }): { system: number; weight: number }[] {
	const start = contract.targets[0]!
	const { dist } = GRAPH.bfs({ graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }, sources: [start], maxHops: MAX_JUMPS })
	const closed = COMBAT.hostileSystems({ state, empire: operator })
	const found: { system: number; weight: number }[] = []
	for (let system = 0; system < dist.length; system++) {
		if (dist[system]! < MIN_JUMPS || dist[system]! > MAX_JUMPS || closed.has(system)) continue
		found.push({ system, weight: EXOTIC.includes(state.worlds.systems.starClass[system]!) ? EXOTIC_FACTOR : 1 })
	}
	return found
}

function progress({ state, contract, arkship }: ProgressParams): void {
	if (contract.stage === PICKUP) {
		const row = NOMAD_CONTRACT_SHARED.weighted({ state, rows: destinations({ state, contract, operator: arkship.empire }) })
		if (row === undefined) return
		contract.system = row.system
		contract.stage = OUTBOUND
		return
	}
	if (contract.stage === OUTBOUND) {
		contract.system = contract.targets[0]!
		contract.stage = HOME
		return
	}
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "unity", amount: UNITY, size: "regular" })
	state.actors.nomads.colonySupports.push({ kind: KIND, colony: contract.body, until: state.day + SUPPORT_DAYS })
}

function aborted({ state, contract }: ContractRef): boolean {
	return contract.body < 0 || state.colonies[contract.body]?.empire !== contract.issuer
}

export const NOMAD_SIGHTSEEING: Record<string, KindModule> = {
	[KIND]: { weight, issue, canOperate: () => true, accepted, progress, aborted, cost: COST, days: C.contractTimeBase, size: "regular", issuerAborted: () => false },
}
