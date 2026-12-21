import { NOMAD_RAIDS } from "@/model/starreach/nomads/raids"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { NOMAD_STATIONS } from "@/model/starreach/nomads/stations"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { QuoteParams, DistrictsParams, FloorParams, SpendParams, SlotsParams, StationLevelParams } from "@/model/starreach/nomads/orders/types"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import type { StationUpgradeParams, ArkBuildParams, EmpireRef, BuildingOrderParams, ModuleOrderParams, NomadResult, StateRef, UpgradeParams, WaystationBuildParams, WaystationModuleParams } from "@/model/starreach/nomads/types"
import type { ArkshipKind } from "@/model/starreach/tables/types"
import { STARBASE_REQUIREMENTS } from "@/model/starreach/starbases/requirements"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const C = TABLE.constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const HALF_CAPACITY = 0.5 // script_values/08_script_values_nomads.txt:299-310 waystation_capacity_factor thresholds
const OVER_CAPACITY = 2
const EARLY_YEARS = 10
const LATE_YEARS = 20
const LATE_CAPACITY = 1.25
const FULL_CAPACITY = 1
const MIN_MODULE_SPEED = 0.1 // starbases/orders MIN_SPEED, the floor of 1 + speed
const MODULES = new Map(TABLE.arkshipModules.map((row) => [row.id, row]))
const SPINAL = new Map(TABLE.arkshipSpinal.map((row) => [row.id, row])) // M37b
const KIND_TECH: Record<ArkshipKind, string> = { civilian: "civilian-arkship", science: "science-arkship", military: "military-arkship" } // common/inline_scripts/megastructures/arkship.txt potential: tech_arkship_construction plus the type tech
const BUILDINGS = new Map<string, { cost: Record<string, number>; prerequisites: string[]; buildDays: number }>([...TABLE.arkshipBuildings, ...TABLE.arkshipComponents].map((row) => [row.id, row])) // M37b; m38c the armor and shield component buildings (00_arkship_component_buildings.txt)
const STATION_MODULES = new Map(TABLE.waystationModules.map((row) => [row.id, row]))
const STATION_LEVELS = TABLE.waystationLevels

// common/ai_budget/01_alloys_budget.txt alloys_expenditure_starbases desired_min: @arkship_cost_alloys_5000 for nomads while has_upgradable_arkship
function upgradeFloor({ state, empire }: FloorParams): number {
	let floor = 0
	for (const arkship of state.actors.nomads.arkships) {
		if (arkship.empire !== empire || arkship.order?.kind === "level") continue
		const next = NOMAD_LEVELS.next({ level: arkship.level })
		if (next !== undefined && PREREQUISITES.met({ state, empire, techs: next.prerequisites })) floor = Math.max(floor, next.cost.alloys ?? 0)
	}
	return floor
}

function spendable({ state, empire, cost }: SpendParams): boolean {
	return SHIPYARDS.affordable({ state, empire, cost })
}

function quote({ kind, target, arkship }: QuoteParams): Record<string, number> | undefined {
	if (kind === "module") return MODULES.get(target)?.cost
	if (kind === "spinal") return SPINAL.get(target)?.cost
	if (kind === "building") return BUILDINGS.get(target)?.cost
	if (kind === "station-module") return STATION_MODULES.get(target)?.cost
	if (kind === "level") return arkship === undefined ? undefined : NOMAD_LEVELS.next({ level: arkship.level })?.cost
	return C.extraArkshipCost
}

function waystationCost({ state, empire }: EmpireRef): Record<string, number> {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const all = Math.max(0, 1 + (mods["waystation-cost"] ?? 0))
	const cost: Record<string, number> = {}
	for (const [resource, amount] of Object.entries(C.waystationCost)) cost[resource] = amount * all * (resource === "influence" ? Math.max(0, 1 + (mods["waystation-influence-cost"] ?? 0)) : 1)
	return cost
}

function usedPercent({ state, empire }: EmpireRef): number {
	const { nomads } = state.actors
	const used = nomads.arkships.filter((arkship) => arkship.empire === empire).length + nomads.waystations.filter((station) => station.empire === empire).length + nomads.projects.filter((project) => project.empire === empire).length
	return used / STARBASE_RECORDS.capacity({ state, empire })
}

function capacityFactor({ state, empire }: EmpireRef): number {
	const percent = usedPercent({ state, empire })
	const years = state.day / PROGRESSION.DAYS_PER_YEAR
	if (percent >= OVER_CAPACITY || (years <= EARLY_YEARS && percent >= HALF_CAPACITY) || (years <= LATE_YEARS && percent >= LATE_CAPACITY)) return 0
	return 1 / (1 + C.capacityPenaltyScale * Math.max(0, percent - FULL_CAPACITY))
}

function usedSlots({ arkship }: SlotsParams): number {
	return arkship.modules.length + (arkship.order?.kind === "module" ? 1 : 0)
}

function stationRow({ station }: StationLevelParams) {
	return STATION_LEVELS.find((row) => row.id === station.level)!
}

function installModule({ state, arkship, module }: ModuleOrderParams): NomadResult {
	const row = MODULES.get(module)
	if (row === undefined) return { accepted: false, reason: "unknown-row" }
	if (arkship.order !== null) return { accepted: false, reason: "busy" }
	if (usedSlots({ arkship }) >= NOMAD_LEVELS.of({ level: arkship.level }).moduleSlots) return { accepted: false, reason: "no-slot" }
	if (!PREREQUISITES.met({ state, empire: arkship.empire, techs: row.prerequisites })) return { accepted: false, reason: "no-tech" }
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: arkship.empire } })
	const factor = Math.max(0, 1 + (mods["starbase-module-cost"] ?? 0)) // starbase_modules_cost_mult, which nomads.6015 module_recycling lowers
	const cost = Object.fromEntries(Object.entries(row.cost).map(([resource, amount]) => [resource, amount * factor]))
	if (!spendable({ state, empire: arkship.empire, cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire: arkship.empire, cost })
	arkship.order = { kind: "module", target: module, remaining: Math.ceil(row.buildDays / Math.max(MIN_MODULE_SPEED, 1 + (mods["starbase-module-speed"] ?? 0))) }
	return { accepted: true }
}

function upgrade({ state, arkship }: UpgradeParams): NomadResult {
	const next = NOMAD_LEVELS.next({ level: arkship.level })
	if (next === undefined) return { accepted: false, reason: "max-level" }
	if (arkship.order !== null) return { accepted: false, reason: "busy" }
	if (!PREREQUISITES.met({ state, empire: arkship.empire, techs: next.prerequisites })) return { accepted: false, reason: "no-tech" }
	if (!SHIPYARDS.affordable({ state, empire: arkship.empire, cost: next.cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire: arkship.empire, cost: next.cost })
	arkship.order = { kind: "level", target: next.id, remaining: next.buildDays }
	return { accepted: true }
}

function installSpinal({ state, arkship, module }: ModuleOrderParams): NomadResult { // M37b
	const row = SPINAL.get(module)
	if (row === undefined) return { accepted: false, reason: "unknown-row" }
	if (arkship.order !== null) return { accepted: false, reason: "busy" }
	if (arkship.spinal !== "" || NOMAD_LEVELS.of({ level: arkship.level }).spinalSlots < 1) return { accepted: false, reason: "no-slot" }
	if (!PREREQUISITES.met({ state, empire: arkship.empire, techs: row.prerequisites })) return { accepted: false, reason: "no-tech" }
	if (!spendable({ state, empire: arkship.empire, cost: row.cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire: arkship.empire, cost: row.cost })
	arkship.order = { kind: "spinal", target: module, remaining: row.buildDays }
	return { accepted: true }
}

function installBuilding({ state, arkship, building }: BuildingOrderParams): NomadResult { // M37b
	const row = BUILDINGS.get(building)
	if (row === undefined) return { accepted: false, reason: "unknown-row" }
	if (arkship.order !== null) return { accepted: false, reason: "busy" }
	if (arkship.buildings.length >= NOMAD_LEVELS.of({ level: arkship.level }).buildingSlots || arkship.buildings.includes(building)) return { accepted: false, reason: "no-slot" }
	if (!PREREQUISITES.met({ state, empire: arkship.empire, techs: row.prerequisites })) return { accepted: false, reason: "no-tech" }
	if (!spendable({ state, empire: arkship.empire, cost: row.cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire: arkship.empire, cost: row.cost })
	arkship.order = { kind: "building", target: building, remaining: row.buildDays }
	return { accepted: true }
}

function buildArkship({ state, empire, kind }: ArkBuildParams): NomadResult { // M37b
	const { nomads } = state.actors
	const needed = [KIND_TECH[kind], "arkship-construction"]
	if (!PREREQUISITES.met({ state, empire, techs: needed })) return { accepted: false, reason: "no-tech" }
	const owned = nomads.arkships.filter((arkship) => arkship.empire === empire).length + nomads.builds.filter((build) => build.empire === empire).length
	if (owned >= C.arkshipBuildCap) return { accepted: false, reason: "locked" }
	if (!spendable({ state, empire, cost: C.extraArkshipCost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire, cost: C.extraArkshipCost })
	nomads.builds.push({ empire, kind, remaining: C.extraArkshipBuildDays })
	return { accepted: true }
}

function buildWaystation({ state, empire, system, contract }: WaystationBuildParams): NomadResult {
	const { nomads } = state.actors
	const first = STATION_LEVELS[0]!
	if (!PREREQUISITES.met({ state, empire, techs: first.prerequisites })) return { accepted: false, reason: "no-tech" }
	if (nomads.waystations.some((station) => station.system === system) || nomads.projects.some((project) => project.system === system)) return { accepted: false, reason: "waystation-exists" }
	if (!contract && state.galaxy.systemOwner[system] !== -1 && state.galaxy.systemOwner[system] !== empire) return { accepted: false, reason: "owned-elsewhere" }
	const owner = state.galaxy.systemOwner[system]!
	if (owner >= 0 && WAR_RECORDS.truceBetween({ state, a: empire, b: owner }) && NOMAD_RAIDS.expelled({ state, owner, nomad: empire })) return { accepted: false, reason: "expelled" } // 30_nomad_waystation.txt:83-92 requires_no_expulsion_truce
	if (contract ? usedPercent({ state, empire }) >= OVER_CAPACITY : capacityFactor({ state, empire }) <= 0) return { accepted: false, reason: "locked" } // contract targets skip the early-years caps, possible_operator keeps used_starbase_capacity_percent < 2
	const cost = waystationCost({ state, empire })
	if (!spendable({ state, empire, cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire, cost })
	nomads.projects.push({ empire, system, remaining: C.waystationBuildDays })
	return { accepted: true }
}

function stationUpgrade({ state, station }: StationUpgradeParams) {
	const row = STATION_LEVELS.find((level) => level.rank === stationRow({ station }).rank + 1)
	if (!row || station.order || station.disabled || !PREREQUISITES.met({ state, empire: station.empire, techs: row.prerequisites })) return
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: station.empire } })
	const factor = Math.max(0, 1 + (mods["waystation-upgrade-cost"] ?? 0))
	const cost = Object.fromEntries(Object.entries(row.cost).map(([key, amount]) => [key, amount * factor]))
	return { row, cost }
}

function upgradeStation({ state, station }: StationUpgradeParams): NomadResult {
	const next = stationUpgrade({ state, station })
	if (!next) return { accepted: false, reason: "not-available" }
	const payment = { state, empire: station.empire, cost: next.cost }
	if (!spendable(payment)) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge(payment)
	station.order = { level: next.row.id, remaining: next.row.buildDays }
	return { accepted: true }
}

function installStationModule({ state, station, module }: WaystationModuleParams): NomadResult {
	const row = STATION_MODULES.get(module)
	if (row === undefined) return { accepted: false, reason: "unknown-row" }
	if (station.order !== null) return { accepted: false, reason: "busy" }
	if (station.modules.length + 1 > stationRow({ station }).moduleSlots || station.modules.includes(module)) return { accepted: false, reason: "no-slot" }
	if (!PREREQUISITES.met({ state, empire: station.empire, techs: row.prerequisites })) return { accepted: false, reason: "no-tech" }
	const rejected = STARBASE_REQUIREMENTS.station({ state, empire: station.empire, system: station.system, row })
	if (rejected !== null) return { accepted: false, reason: rejected === "wrong-site" ? "wrong-site" : "not-available" }
	if (!spendable({ state, empire: station.empire, cost: row.cost })) return { accepted: false, reason: "unaffordable" }
	SHIPYARDS.charge({ state, empire: station.empire, cost: row.cost })
	station.order = { module, remaining: row.buildDays }
	return { accepted: true }
}

function addDistricts({ state, body, delta }: DistrictsParams): void {
	const { deposits } = state.worlds
	const slots = deposits.districtSlots[body]! + delta
	deposits.districtSlots[body] = slots
	deposits.generatorCap[body] = slots
	deposits.miningCap[body] = slots
	deposits.farmingCap[body] = slots
}

function advance({ state }: StateRef): void {
	const { nomads } = state.actors
	for (const arkship of nomads.arkships) {
		if (arkship.order === null) continue
		arkship.order.remaining -= arkship.disabled ? 0 : DAYS_PER_MONTH
		if (arkship.order.remaining > 0) continue
		if (arkship.order.kind === "module") {
			arkship.modules.push(arkship.order.target)
			NOMAD_ARMS.refresh({ state, arkship }) // M37b
			nomads.stats.modules += 1
		} else if (arkship.order.kind === "spinal") { // M37b
			arkship.spinal = arkship.order.target
			nomads.stats.modules += 1
		} else if (arkship.order.kind === "building") { // M37b
			const before = NOMAD_ARMS.maxLayers({ state, arkship })
			arkship.buildings.push(arkship.order.target)
			const after = NOMAD_ARMS.maxLayers({ state, arkship })
			arkship.layers.armor += after.armor - before.armor
			arkship.layers.shield += after.shield - before.shield
			nomads.stats.modules += 1
		} else {
			const previous = NOMAD_LEVELS.of({ level: arkship.level }).districts
			arkship.level = arkship.order.target
			addDistricts({ state, body: arkship.body, delta: NOMAD_LEVELS.of({ level: arkship.level }).districts - previous })
			arkship.layers = NOMAD_ARMS.maxLayers({ state, arkship }) // M37b
			nomads.stats.upgrades += 1
		}
		arkship.order = null
	}
	for (const station of nomads.waystations) {
		if (station.order === null) continue
		station.order.remaining -= DAYS_PER_MONTH
		if (station.order.remaining > 0) continue
		if ("level" in station.order) {
			station.level = station.order.level
			nomads.stats.upgrades += 1
		} else {
			station.modules.push(station.order.module)
			nomads.stats.modules += 1
		}
		station.order = null
	}
	for (const build of nomads.builds) build.remaining -= DAYS_PER_MONTH // M37b
	for (const project of nomads.projects) project.remaining -= DAYS_PER_MONTH
	for (const project of nomads.projects.filter((entry) => entry.remaining <= 0)) {
		nomads.waystations.push(NOMAD_STATIONS.create({ state, empire: project.empire, system: project.system, modules: [] }))
		nomads.stats.waystations += 1
	}
	nomads.projects = nomads.projects.filter((project) => project.remaining > 0)
}

export const NOMAD_ORDERS = { quote, stationUpgrade, upgradeStation, waystationCost, capacityFactor, upgradeFloor, buildArkship, installModule, installSpinal, installBuilding, upgrade, buildWaystation, installStationModule, advance, addDistricts }
