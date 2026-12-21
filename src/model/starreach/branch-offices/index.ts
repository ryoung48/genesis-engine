import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import type {
	BranchOffice,
	BranchOfficeParams,
	BranchOfficeRejection,
	BranchOfficeResult,
	BuildRef,
	ColonyRef,
	CostParams,
	JumpsRef,
	OfficeAtParams,
	OfficeRef,
	OwnerColonyRef,
	StateRef,
} from "@/model/starreach/branch-offices/types"
import { GRAPH } from "@/model/shared/graph"
import { MATH } from "@/model/shared/math/core"
import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { ECONOMY } from "@/model/starreach/economy"
import type { ResourceId } from "@/model/starreach/economy/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { BranchOfficeBuildingRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"

const TABLE = TABLES.branchOffices()
const C = TABLE.constants[0]
const ROWS = BRANCH_OFFICE_FOOTPRINT.ROWS
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const CRIME_MAX = C.maxCrime
const CLOSE_CRIME_BELOW = 1
const NO_CLOSE = -1
const UNBOUNDED_HOPS = 1000
const PERCENT = 100
const UNSUPPORTED_HOSTS = new Set(["ai-world", "gray-goo"])
const ARTIFICIAL_HOSTS = new Set(["habitat", "ring-seam", "ring-seam-damaged", "ring-segment", "ring-shattered-habitable", "ring-tech", "ring-tech-damaged", "machine", "machine-broken", "ecumenopolis", "hive", "ai-world", "gray-goo"])
const FANATIC_PURIFIER = "fanatic-purifiers"
const TIES = ["commercial", "federation", "subject"] as const

function row({ id }: { id: string }): BranchOfficeBuildingRow | undefined {
	return ROWS.get(id)
}

function officeAt({ state, owner, colony }: OfficeAtParams): BranchOffice | undefined {
	return state.branchOffices.offices.find((office) => office.owner === owner && office.colony === colony)
}

function tied({ state, a, b }: { state: StateRef["state"]; a: number; b: number }): boolean {
	return TIES.some((kind) => RELATIONS.holds({ state, kind, from: a, to: b }) || RELATIONS.holds({ state, kind, from: b, to: a }))
}

function legal({ state, owner, host }: { state: StateRef["state"]; owner: number; host: number }): boolean {
	return !BRANCH_OFFICE_FOOTPRINT.syndicate({ state, empire: owner }) || tied({ state, a: owner, b: host })
}

function cooling({ state, empire, colony }: OwnerColonyRef): boolean {
	return state.branchOffices.cooldowns.some((entry) => entry.owner === empire && entry.until > state.day && (entry.colony === colony || entry.colony < 0))
}

function jumps({ state, empire, colony }: JumpsRef): number {
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [state.galaxy.homes[empire]!], maxHops: UNBOUNDED_HOPS })
	return Math.max(0, dist[state.colonies[colony]!.system]!)
}

function cost({ state, empire, jumps: hops }: CostParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const base = Math.min(C.influenceCostMax, C.influenceCostBase + C.influenceCostPerJump * hops)
	return base * Math.max(0, 1 + (mods["branch-office-cost"] ?? 0))
}

function hostCheck({ state, empire, colony }: OwnerColonyRef): BranchOfficeRejection | null {
	const host = state.colonies[colony]
	if (host === undefined) return "unknown-colony"
	if (host.empire === empire) return "own-colony"
	const record = ACTOR_ROSTER.kindOf({ state, empire: host.empire })
	if (record !== "regular" || state.wars.eliminated.includes(host.empire) || UNSUPPORTED_HOSTS.has(state.worlds.bodies.classId[host.body]!)) return "unsupported-host"
	if (state.governments[host.empire]?.civics.includes(FANATIC_PURIFIER) && state.species[host.empire]?.speciesClass !== state.species[empire]?.speciesClass) return "unsupported-host"
	if (BRANCH_OFFICE_FOOTPRINT.syndicate({ state, empire })) {
		if (RELATIONS.atWar({ state, a: empire, b: host.empire }) || WAR_RECORDS.truceBetween({ state, a: empire, b: host.empire })) return "at-war-or-truce"
	} else if (!tied({ state, a: empire, b: host.empire })) return "no-tie"
	return null
}

function check({ state, empire, colony }: OwnerColonyRef): BranchOfficeRejection | null {
	if (state.stockpiles[empire] === undefined || !BRANCH_OFFICE_FOOTPRINT.megacorp({ state, empire }) || !ACTOR_ROSTER.runsAi({ state, empire })) return "not-megacorp"
	const refused = hostCheck({ state, empire, colony })
	if (refused !== null) return refused
	if (officeAt({ state, owner: empire, colony }) !== undefined) return "has-office"
	if (BRANCH_OFFICE_FOOTPRINT.syndicate({ state, empire }) && cooling({ state, empire, colony })) return "cooldown"
	return state.stockpiles[empire]!.resources.influence >= cost({ state, empire, jumps: jumps({ state, empire, colony }) }) ? null : "unaffordable"
}

function hostTrade({ state, colony }: ColonyRef): number {
	const entry = state.colonies[colony]!
	const flows = RESOURCE_STOCK.zero()
	ECONOMY.colonyFlows({ state, colony: entry, flows, kind: state.empireTypes[entry.empire]!.kind })
	return flows.trade
}

function syndicateMult({ state, office }: OfficeRef): number {
	if (!BRANCH_OFFICE_FOOTPRINT.syndicate({ state, empire: office.owner }) || office.legal) return 1
	const crime = MATH.clamp({ value: state.colonies[office.colony]!.stability.crime / CRIME_MAX, lo: 0, hi: 1 })
	return 1 + C.syndicateLowCrimeMult + (C.syndicateHighCrimeMult - C.syndicateLowCrimeMult) * crime
}

function valueOf({ state, office }: OfficeRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: office.owner } })
	return Math.max(0, C.incomeScale * hostTrade({ state, colony: office.colony }) * Math.max(0, 1 + (mods["branch-office-value"] ?? 0)) * syndicateMult({ state, office }))
}

function establish({ state, empire, colony }: OwnerColonyRef): BranchOffice {
	const price = cost({ state, empire, jumps: jumps({ state, empire, colony }) })
	state.stockpiles[empire]!.resources.influence -= price
	const host = state.colonies[colony]!.empire
	const office: BranchOffice = { id: state.branchOffices.nextOffice, owner: empire, colony, building: "", buildLeft: 0, value: 0, legal: legal({ state, owner: empire, host }), since: state.day, closeDay: NO_CLOSE }
	state.branchOffices.nextOffice += 1
	state.branchOffices.offices.push(office)
	office.value = valueOf({ state, office })
	MODIFIERS.invalidate()
	return office
}

function close({ state, office }: OfficeRef): void {
	state.branchOffices.offices = state.branchOffices.offices.filter((entry) => entry.id !== office.id)
	MODIFIERS.invalidate()
}

function buildCheck({ state, office, building }: BuildRef): BranchOfficeRejection | null {
	const host = state.colonies[office.colony]!
	if (office.building !== "") return "building-busy"
	if (BRANCH_OFFICE_FOOTPRINT.ofHost({ state, colony: office.colony }).filter((entry) => entry.building !== "").length >= BRANCH_OFFICE_FOOTPRINT.slots({ state, colony: office.colony })) return "no-slot"
	if (!BRANCH_OFFICE_FOOTPRINT.atom({ state, office, atoms: building.ownerNeeds })) return "not-allowed"
	const hostClass = state.worlds.bodies.classId[host.body]!
	if (building.hostExcluded.includes(hostClass) || (building.hostNotArtificial === true && ARTIFICIAL_HOSTS.has(hostClass))) return "not-allowed"
	if (building.needsMajorCapital && host.capitalTier < 2) return "not-allowed"
	if (COLONY.totalPops({ groups: host.groups }) < building.minPops) return "not-allowed"
	const stock = state.stockpiles[office.owner]!.resources
	return Object.entries(building.cost).every(([resource, amount]) => stock[resource as ResourceId] >= amount) ? null : "unaffordable"
}

function build({ state, office, building }: BuildRef): void {
	const stock = state.stockpiles[office.owner]!.resources
	for (const [resource, amount] of Object.entries(building.cost)) stock[resource as ResourceId] -= amount
	office.building = building.id
	office.buildLeft = Math.max(1, Math.round(building.buildDays / DAYS_PER_MONTH))
}

function validate({ state, command }: BranchOfficeParams): BranchOfficeResult {
	const { empire, op } = command
	const refuse = (reason: BranchOfficeRejection): BranchOfficeResult => ({ accepted: false, reason })
	if (state.stockpiles[empire] === undefined || !BRANCH_OFFICE_FOOTPRINT.megacorp({ state, empire })) return refuse("not-megacorp")
	if (op.action === "establish") {
		const reason = check({ state, empire, colony: op.colony })
		return reason === null ? { accepted: true } : refuse(reason)
	}
	const office = state.branchOffices.offices.find((entry) => entry.id === op.office && entry.owner === empire)
	if (office === undefined) return refuse("unknown-office")
	if (op.action === "close") return { accepted: true }
	const building = ROWS.get(op.building)
	if (building === undefined) return refuse("unknown-building")
	const reason = buildCheck({ state, office, building })
	return reason === null ? { accepted: true } : refuse(reason)
}

function apply({ state, command }: BranchOfficeParams): void {
	const { empire, op } = command
	if (op.action === "establish") establish({ state, empire, colony: op.colony })
	else {
		const office = state.branchOffices.offices.find((entry) => entry.id === op.office)!
		if (op.action === "close") close({ state, office })
		else build({ state, office, building: ROWS.get(op.building)! })
	}
}

function counterpart({ office }: Pick<OfficeRef, "office">): void {
	const building = ROWS.get(office.building)
	if (building === undefined || building.destroyedBy === "") return
	if ((building.destroyedBy === "legit") === office.legal) {
		office.building = building.convertTo
		office.buildLeft = 0
		MODIFIERS.invalidate()
	}
}

function pay({ state, office }: OfficeRef): void {
	const building = ROWS.get(office.building)
	if (building === undefined || office.buildLeft > 0) return
	const stock = state.stockpiles[office.owner]!.resources
	for (const [resource, amount] of Object.entries(building.upkeep)) stock[resource as ResourceId] = Math.max(0, stock[resource as ResourceId] - amount)
	for (const entry of building.produces) stock[entry.resource as ResourceId] += entry.amount * (entry.scaled ? 1 + office.value / PERCENT : 1)
}

function exposed({ state, office }: OfficeRef): boolean {
	return !office.legal && office.closeDay === NO_CLOSE && state.colonies[office.colony]!.stability.crime < CLOSE_CRIME_BELOW && !cooling({ state, empire: office.owner, colony: -1 })
}

function exposure({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const open = state.branchOffices.offices.filter((office) => exposed({ state, office }))
	if (open.length === 0 || rng.random() >= C.crimeCloseChance) return
	const office = rng.choice(open)
	office.closeDay = state.day + C.crimeCloseDays + rng.randint(0, C.crimeCloseRandomDays)
}

function settleExposure({ state }: StateRef): void {
	for (const office of [...state.branchOffices.offices]) {
		if (office.closeDay === NO_CLOSE || office.closeDay > state.day) continue
		if (!office.legal && state.colonies[office.colony]!.stability.crime < CLOSE_CRIME_BELOW) {
			state.branchOffices.cooldowns.push({ owner: office.owner, colony: office.colony, until: state.day + C.criminalCooldownDays })
			state.branchOffices.cooldowns.push({ owner: office.owner, colony: -1, until: state.day + C.criminalCooldownDays })
			close({ state, office })
		} else office.closeDay = NO_CLOSE
	}
}

function month({ state }: StepParams): void {
	if (state.branchOffices.offices.length === 0 && state.branchOffices.cooldowns.length === 0) return
	state.branchOffices.cooldowns = state.branchOffices.cooldowns.filter((entry) => entry.until > state.day)
	for (const office of [...state.branchOffices.offices]) {
		const host = state.colonies[office.colony]
		if (host === undefined || state.wars.eliminated.includes(host.empire) || !BRANCH_OFFICE_FOOTPRINT.megacorp({ state, empire: office.owner }) || state.wars.eliminated.includes(office.owner)) {
			close({ state, office })
			continue
		}
		office.legal = legal({ state, owner: office.owner, host: host.empire })
		if (office.buildLeft > 0) office.buildLeft -= 1
		counterpart({ office })
		office.value = valueOf({ state, office })
		pay({ state, office })
	}
	exposure({ state })
	settleExposure({ state })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Branch offices", source: BRANCH_OFFICE_FOOTPRINT.modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const BRANCH_OFFICES = { row, officeAt, check, cost, jumps, value: valueOf, buildCheck, validate, apply, month, registration, legal, hostCheck }
