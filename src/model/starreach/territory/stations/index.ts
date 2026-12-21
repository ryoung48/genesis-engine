import { COLONY_FEATURES } from "@/model/starreach/colonies/features" // M47
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { BODIES } from "@/model/starreach/generation/bodies"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceId } from "@/model/starreach/economy/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { StationKind } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { Deposit } from "@/model/starreach/tables/types"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { Cost, ProjectResult } from "@/model/starreach/territory/projects/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import type {
	BodyParams,
	OpenDepositsParams,
	CompleteParams,
	EmpireStationsParams,
	StationCandidate,
	Station,
	StationParams,
	SystemParams,
} from "@/model/starreach/territory/stations/types"

const STATION_COST: Cost = { resource: "minerals", amount: 100 }
const STATION_BUILD_DAYS = 120
const STATION_UPKEEP_ENERGY = 1
const STATION_ROWS = new Map<string, Deposit>(
	TABLES.deposits()
		.deposits.filter((row) => row.station !== null)
		.map((row) => [row.id, row]),
)

const HARVESTER_BUILDING = "nanite-harvester"
const HARVESTER_DEPOSIT = STATION_ROWS.get("nanite-harvester-deposit")!
const HARVESTER_UPKEEP_ENERGY = 4
const MINERAL_CLASSES = new Set(["asteroid", "molten", "toxic", "frozen", "barren", "barren-cold", "broken", "shattered", "shattered-2"])

function harvested({ state, body }: BodyParams): boolean {
	if (!MINERAL_CLASSES.has(state.worlds.bodies.classId[body]!)) return false
	const base = STARBASE_RECORDS.baseAt({ state, system: state.worlds.bodies.system[body]! })
	return base !== undefined && base.buildings.includes(HARVESTER_BUILDING)
}

function stationDeposits({ state, body }: BodyParams): Deposit[] {
	const rows: Deposit[] = []
	for (const id of state.worlds.deposits.deposits[body] ?? []) {
		const row = STATION_ROWS.get(id)
		if (row) rows.push(row)
	}
	if (harvested({ state, body })) rows.push(HARVESTER_DEPOSIT)
	return rows
}

function outputOf({ state, body }: BodyParams): number {
	let total = 0
	for (const row of stationDeposits({ state, body })) {
		for (const amount of Object.values(row.produces)) total += amount
	}
	return total
}

function producedBy({ state, body, empire }: OpenDepositsParams): Record<string, number> {
	const produced: Record<string, number> = {}
	for (const row of openDeposits({ state, body, empire })) {
		for (const [resource, amount] of Object.entries(row.produces)) produced[resource] = (produced[resource] ?? 0) + amount
	}
	return produced
}

function systemResources({ state, system }: SystemParams): ResourceId[] {
	const found = new Set<ResourceId>()
	for (const body of BODIES.ofSystem({ state, system })) {
		for (const row of stationDeposits({ state, body })) {
			for (const resource of Object.keys(row.produces)) found.add(resource as ResourceId)
		}
	}
	return [...found]
}

function openDeposits({ state, body, empire }: OpenDepositsParams): Deposit[] {
	return stationDeposits({ state, body }).filter((row) => PREREQUISITES.met({ state, empire, techs: row.prerequisites })) // M27 strategic deposits need their mine tech
}

function built({ state, body }: BodyParams): boolean {
	return state.territory.stations.some((station) => station.body === body)
}

function researchStations({ state, system }: SystemParams): Station[] {
	return state.territory.stations.filter((station) => state.worlds.bodies.system[station.body] === system && stationDeposits({ state, body: station.body }).some((row) => row.station === "research"))
}

function destroyResearch({ state, system }: SystemParams): number { // M45b
	const doomed = new Set(researchStations({ state, system }))
	state.territory.stations = state.territory.stations.filter((station) => !doomed.has(station))
	return doomed.size
}

function candidates({ state, empire }: EmpireStationsParams): StationCandidate[] {
	const found: StationCandidate[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== empire) return
		for (const body of BODIES.ofSystem({ state, system })) {
			if (built({ state, body }) || PROJECTS.targeted({ state, kind: "station", target: body })) continue
			const open = openDeposits({ state, body, empire })
			const output = open.reduce((total, row) => total + Object.values(row.produces).reduce((sum, amount) => sum + amount, 0), 0)
			if (output > 0) found.push({ body, output, produces: producedBy({ state, body, empire }) })
		}
	})
	return found
}

function seed({ state }: StepParams): void {
	state.galaxy.homes.forEach((system, empire) => {
		let mines = 4
		let labs = 1
		for (const { body } of candidates({ state, empire }).sort((a,b)=>b.output-a.output)) {
			if (state.worlds.bodies.system[body] !== system || state.colonies.some(colony=>colony.body===body)) continue
			const research = openDeposits({ state, body, empire }).some(row=>row.station==="research")
			if (research ? !labs : !mines) continue
			if (research) labs--
			else mines--
			state.territory.stations.push({ empire, body })
			if (!mines && !labs) break
		}
		refresh({ state, empire })
	})
}

function validate({ state, command }: StationParams): ProjectResult {
	const checked = PROJECTS.checkShip({ state, empire: command.empire, ship: command.ship, role: "construction" })
	if (!checked.accepted) return checked
	const { body, empire } = command
	if (!Number.isInteger(body) || body < 0 || body >= state.worlds.bodies.count) {
		return { accepted: false, reason: "unknown-body" }
	}
	if (state.galaxy.systemOwner[state.worlds.bodies.system[body]!] !== empire) {
		return { accepted: false, reason: "not-owned-system" }
	}
	if (stationDeposits({ state, body }).length === 0) return { accepted: false, reason: "no-station-deposit" }
	if (built({ state, body })) return { accepted: false, reason: "already-built" }
	if (PROJECTS.targeted({ state, kind: "station", target: body })) return { accepted: false, reason: "targeted" }
	if (!PROJECTS.reachable({ state, ship: command.ship, system: state.worlds.bodies.system[body]! })) {
		return { accepted: false, reason: "unreachable" }
	}
	if (!PROJECTS.affordable({ state, empire, cost: STATION_COST })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function apply({ state, command }: StationParams): void {
	const { empire, ship, body } = command
	PROJECTS.charge({ state, empire, cost: STATION_COST })
	PROJECTS.start({
		state,
		project: { kind: "station", empire, ship, system: state.worlds.bodies.system[body]!, body, remaining: STATION_BUILD_DAYS },
	})
}

function refresh({ state, empire }: EmpireStationsParams): void {
	const income = RESOURCE_STOCK.zero()
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	for (const station of state.territory.stations) {
		if (station.empire !== empire) continue
		income.energy -= STATION_UPKEEP_ENERGY
		if (harvested({ state, body: station.body })) income.energy -= HARVESTER_UPKEEP_ENERGY
		const features = COLONY_FEATURES.ofBody({ state, body: station.body }) // M47 dyson swarm and arc furnace planet modifiers
		for (const row of openDeposits({ state, body: station.body, empire })) {
			const mult = Math.max(0, 1 + (mods[`station-output:${row.station as StationKind}`] ?? 0) + (features[`station-output:${row.station as StationKind}`] ?? 0) + STARBASE_EFFECTS.systemStationMult({ state, system: state.worlds.bodies.system[station.body]!, kind: row.station as StationKind })) // M21 astromining bay
			for (const [resource, amount] of Object.entries(row.produces)) {
				if (resource in income) income[resource as ResourceId] += amount * mult
			}
		}
	}
	state.stockpiles[empire]!.stationIncome = income
}

function complete({ state, project }: CompleteParams): void {
	state.territory.stations.push({ empire: project.empire, body: project.body })
	refresh({ state, empire: project.empire })
}

function month({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) refresh({ state, empire })
}

export const STATIONS = { seed, STATION_COST, STATION_BUILD_DAYS, researchStations, destroyResearch, candidates, outputOf, producedBy, systemResources, validate, apply, complete, refresh, month }
