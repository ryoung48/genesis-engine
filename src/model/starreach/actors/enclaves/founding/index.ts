import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { MERCENARIES } from "@/model/starreach/actors/enclaves/mercenaries"
import type { FleetRef, FoundParams, SystemParams } from "@/model/starreach/actors/enclaves/founding/types"
import type { EmpireRef, EnclaveRejection } from "@/model/starreach/actors/enclaves/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMBAT } from "@/model/starreach/combat"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { COMMAND_LIMIT } from "@/model/starreach/fleets/command-limit"
import { BODIES } from "@/model/starreach/generation/bodies"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.enclaves()
const C = TABLE.constants[0]
const F = TABLE.founding
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const ASTEROID_CLASSES = new Set(TABLES.planetClasses().classes.filter((row) => row.isAsteroid).map((row) => row.id))
const GESTALT_ETHIC = "collective"
const GESTALT_EXCEPTION_CIVIC = "machine-tactical-algorithms"
const BARRED_CIVIC = "fanatic-purifiers"

function capacity({ state, empire }: EmpireRef): number {
	const government = state.governments[empire]!
	const perks = state.traditions[empire]?.perks ?? []
	const total = F.capacity.reduce((sum, row) => sum + ((row.kind === "civic" ? government.civics : perks).includes(row.id) ? row.value : 0), 0)
	return Math.min(C.capacityMax, total)
}

function held({ state, empire }: EmpireRef): number {
	return state.actors.enclaves.founded.filter((entry) => entry.founder === empire && !state.wars.eliminated.includes(entry.enclave)).length
}

function allowed({ state, empire }: EmpireRef): boolean {
	const { ethics, civics } = state.governments[empire]!
	return !civics.includes(BARRED_CIVIC) && (!ethics.includes(GESTALT_ETHIC) || civics.includes(GESTALT_EXCEPTION_CIVIC))
}

function hasMoonOrAsteroid({ state, system }: SystemParams): boolean {
	const { bodies } = state.worlds
	return BODIES.ofSystem({ state, system }).some((body) => bodies.parent[body]! >= 0 || ASTEROID_CLASSES.has(bodies.classId[body]!))
}

function holdsEnclave({ state, system }: SystemParams): boolean {
	return ACTOR_ROSTER.ofKind({ state, kind: "enclave" }).some((record) => state.galaxy.homes[record.empire] === system || state.galaxy.systemOwner[system] === record.empire)
}

function contested({ state, empire, fleet }: FleetRef): boolean {
	return state.fleets.fleets.some((other) => other.system === fleet.system && other.empire !== empire && other.travelLeft === 0 && COMBAT.hostile({ state, a: empire, b: other.empire }))
}

function commanded({ state, empire, fleet }: FleetRef): boolean {
	return state.leaders[empire]!.roster.some((leader) => leader.assignment.kind === "fleet" && leader.assignment.id === fleet.id)
}

function check({ state, empire, fleet }: FoundParams): EnclaveRejection | null {
	if (fleet.empire !== empire || fleet.role !== "military") return "unknown-fleet"
	if (allowed({ state, empire }) && capacity({ state, empire }) - held({ state, empire }) < 1) return "no-capacity"
	if (!allowed({ state, empire }) || fleet.travelLeft > 0 || !commanded({ state, empire, fleet })) return "not-eligible"
	if (COMMAND_LIMIT.used({ state, empire, ships: fleet.ships }) < F.fleetSize) return "not-eligible"
	const { system } = fleet
	if (state.galaxy.systemOwner[system] !== empire || contested({ state, empire, fleet }) || holdsEnclave({ state, system }) || !hasMoonOrAsteroid({ state, system })) return "not-eligible"
	const stock = state.stockpiles[empire]!.resources
	return stock.energy >= F.energy && stock.alloys >= F.alloys && stock.influence >= F.influence ? null : "unaffordable"
}

function found({ state, empire, fleet }: FoundParams): void {
	const stock = state.stockpiles[empire]!.resources
	stock.energy -= F.energy
	stock.alloys -= F.alloys
	stock.influence -= F.influence
	const { system } = fleet
	const holder = state.galaxy.systemOwner[system]!
	const enclave = ACTOR_EMPIRES.create({ state, kind: "enclave", type: F.country.id, system, archetype: "biological", ethicWeights: { [F.country.ethic]: 1 }, authority: F.country.authority, civics: [], techTier: C.techTier, resources: {}, pops: 0, cluster: -1, personality: "" })
	ACTOR_EMPIRES.release({ state, empire: enclave })
	state.galaxy.systemOwner[system] = holder
	for (const leader of state.leaders[empire]!.roster) if (leader.assignment.kind === "fleet" && leader.assignment.id === fleet.id) leader.assignment = { kind: "none" }
	RELATIONS.meet({ state, a: empire, b: enclave })
	TRUST.add({ state, holder: enclave, target: empire, amount: F.trust })
	MERCENARIES.adopt({ state, fleet, enclave })
	state.actors.enclaves.founded.push({ enclave, founder: empire, day: state.day })
	ACTOR_ROSTER.recordOf({ state, empire: enclave })!.nextDay = state.day + C.rebuildMonths * DAYS_PER_MONTH
}

export const ENCLAVE_FOUNDING = { capacity, held, check, found }
