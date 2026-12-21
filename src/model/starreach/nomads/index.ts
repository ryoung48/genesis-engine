import { NOMAD_ACTIONS } from "@/model/starreach/nomads/actions"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { ACTOR_PLACEMENT } from "@/model/starreach/actors/placement"
import { COLONY } from "@/model/starreach/colonies"
import type { ZoneSlot } from "@/model/starreach/colonies/types"
import { ECONOMY } from "@/model/starreach/economy"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_LAUNCH } from "@/model/starreach/nomads/launch"
import { NOMAD_ORDERS } from "@/model/starreach/nomads/orders"
import { NOMAD_STATIONS } from "@/model/starreach/nomads/stations"
import { NOMAD_STOCKPILE } from "@/model/starreach/nomads/stockpile"
import { NOMAD_RECOVERY } from "@/model/starreach/nomads/recovery"
import { NOMAD_RELOCATE } from "@/model/starreach/nomads/relocate"
import { NOMAD_ECONOMY } from "@/model/starreach/nomads/economy"
import { NOMAD_RESERVES } from "@/model/starreach/nomads/reserves"
import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import type { ArkshipKind, GrantDiet } from "@/model/starreach/tables/types"
import { SPECIES } from "@/model/starreach/species"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { Arkship, ArkshipRef, EmpireRef, GrantRef, StateRef, SystemRef } from "@/model/starreach/nomads/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const SCENARIO = TABLES.galaxySize().scenario[0]
const ACTORS = TABLES.actors().constants[0]
const START = ECONOMY.CONSTANTS.startingCapital
const DIETS: GrantDiet[] = ["food", "machine", "lithoid", "infernal"] // 01_start_of_game_effects.txt give_starting_resources_effect, if / else_if order
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const START_KINDS: ArkshipKind[] = ["civilian", "science", "military"] // common/scripted_effects/01_start_of_game_effects.txt:5347-5357 starting_civilian/science/military_arkship
const KIND_TECH: Record<ArkshipKind, string> = { civilian: "civilian-arkship", science: "science-arkship", military: "military-arkship" } // common/ship_sizes/29_nomads_dlc_ships.txt:102 the prerequisites of a starting arkship are added in code
const ENGINEERING_BAY = "arkship-engineering-bay" // common/starbase_modules/00_arkship_utility_modules.txt:4 on_finished set_ship_construction_type = starbase_shipyard
const REPAIR_FRACTION = 0.1 // matches COMBAT.REPAIR_PER_MONTH for ships that are not disabled
const START_MODULES = ["arkship-engineering-bay", "arkship-docking-bay"] // common/scripted_effects/nomads_effects.txt:3411-3465 initialize_arkship_starbase_effect slot1/slot2
const CARAVAN_CIVICS = ["caravan-masters", "caravan-masters-corporate"] // common/governments/civics/00_civics.txt:4471 civic_caravan_masters, 03_corporate_civics.txt:2777
const CARAVAN_START_MODULES = ["waystation-energy-module", "waystation-mining-module"] // common/scripted_effects/01_start_of_game_effects.txt:5150 nomad_country_initial_setup_effect
const ARKSHIP_SPEED = NOMAD_LEVELS.ARKSHIP_SPEED

function arkshipOf({ state, empire }: EmpireRef): Arkship | undefined {
	return state.actors.nomads.arkships.find((arkship) => arkship.empire === empire)
}

function isNomad({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]?.nomadic === true
}

function grantHolds({ state, empire, when }: GrantRef): boolean {
	const species = state.species[empire]!
	if (when === "food") return SPECIES.primary(species).upkeep.some((row) => row.resource === "food")
	return when === "infernal" || species.archetype === when
}

function grant({ state, empire }: EmpireRef): void {
	const { resources } = state.stockpiles[empire]!
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
	if (gestalt) resources["consumer-goods"] = 0 // country_uses_consumer_goods_game_start
	const diet = DIETS.find((when) => grantHolds({ state, empire, when }))
	for (const row of TABLE.startGrants) {
		if (row.group !== "always" && row.group !== diet && !(row.group === "regular" && !gestalt)) continue
		for (const [resource, amount] of Object.entries(row.resources)) {
			const key = resource as ResourceId
			resources[key] = Math.min(ECONOMY.CONSTANTS.stockpileCaps[key] ?? Number.POSITIVE_INFINITY, resources[key] + amount)
		}
	}
	NOMAD_RESERVES.open({ state, empire })
}

function found({ state, empire, system, kind }: SystemRef & { empire: number; kind: ArkshipKind }): void {
	ACTOR_EMPIRES.grantAncestry({ state, empire, roots: [KIND_TECH[kind]] })
	const body = NOMAD_LAUNCH.body({ state, system })
	const colony = COLONY.found({ state, empire, body, pops: START.pops })
	colony.capitalTier = START.capitalTier
	for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = START.districts[district] ?? 0
	for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = START.zones[slot] ?? ""
	colony.buildings = START.buildings.map((building) => ({ slot: building.slot as ZoneSlot, id: building.id }))
	state.worlds.bodies.homeEmpire[body] = empire
	const { nomads } = state.actors
	nomads.arkships.push({ id: nomads.nextId++, empire, level: NOMAD_LAUNCH.levelFor({ kind }).id, system, body, modules: [...START_MODULES], order: null, destination: -1, arriveDay: -1, harvestBody: -1, harvestDone: 0, collectDone: -1, idleSince: state.day, layers: { shield: 0, armor: 0, hull: 0 }, disabled: false, weapons: [], spinal: "", buildings: ["arkship-armor", "arkship-shield"], compact: 0, action: null, cooldowns: {} })
	const ship = nomads.arkships[nomads.arkships.length - 1]!
	NOMAD_ARMS.fresh({ state, arkship: ship })
	if (state.governments[empire]!.civics.some((civic) => CARAVAN_CIVICS.includes(civic))) {
		nomads.waystations.push(NOMAD_STATIONS.create({ state, empire, system, modules: [...CARAVAN_START_MODULES] }))
		nomads.stats.waystations += 1
	}
}

function place({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const taken: number[] = [...state.galaxy.homes, ...state.actors.records.map((record) => state.galaxy.homes[record.empire]!)]
	for (let index = 0; index < SCENARIO.nomadEmpireDefault; index++) {
		const open = ACTOR_PLACEMENT.free({ state, minJumps: ACTORS.borderJumps + 1, taken, minSqDistance: 0 })
		if (open.length === 0) return
		const system = rng.choice(open)
		const empire = ACTOR_EMPIRES.create({ state, kind: "nomad", type: "nomad", system, archetype: "biological", ethicWeights: {}, authority: "", civics: [], techTier: 0, resources: START.stockpile, pops: 0, cluster: -1, personality: "" })
		ACTOR_EMPIRES.release({ state, empire })
		grant({ state, empire })
		found({ state, empire, system, kind: START_KINDS[index % START_KINDS.length]! }) // deviation: our own rotation; 01_start_of_game_effects.txt:5347-5357 sets the starting type from the origin and empire flags
		taken.push(system)
	}
}

function upkeep({ state, arkship }: ArkshipRef): void {
	const level = NOMAD_LEVELS.of({ level: arkship.level })
	const stock = state.stockpiles[arkship.empire]!.resources
	stock.energy = Math.max(0, stock.energy - level.upkeepEnergy)
	stock.alloys = Math.max(0, stock.alloys - level.upkeepAlloys)
}

function stationUpkeep({ state }: StateRef): void {
	for (const station of state.actors.nomads.waystations) {
		const stock = state.stockpiles[station.empire]!.resources
		const level = TABLE.waystationLevels.find((row) => row.id === station.level)!
		stock.energy = Math.max(0, stock.energy - level.upkeepEnergy)
		stock.trade = Math.max(0, stock.trade - level.upkeepTrade)
	}
}

function finishBuilds({ state }: StateRef): void {
	const { nomads } = state.actors
	for (const build of nomads.builds.filter((entry) => entry.remaining <= 0)) {
		const mother = nomads.arkships.find((arkship) => arkship.empire === build.empire)
		if (mother === undefined) continue
		NOMAD_LAUNCH.launch({ state, empire: build.empire, system: mother.system, kind: build.kind })
		nomads.stats.arkships += 1
	}
	nomads.builds = nomads.builds.filter((build) => build.remaining > 0)
}

function syncYard({ state, arkship }: ArkshipRef): void {
	if (!arkship.modules.includes(ENGINEERING_BAY)) return
	const yard = state.fleets.yards.find((entry) => entry.empire === arkship.empire)
	if (yard === undefined) SHIPYARDS.addYard({ state, empire: arkship.empire, system: arkship.system })
	else yard.system = arkship.system
}

function month({ state }: StateRef): void {
	const { nomads } = state.actors
	for (const arkship of nomads.arkships) {
		upkeep({ state, arkship })
		NOMAD_ARMS.mend({ state, arkship, fraction: REPAIR_FRACTION }) // M37b
		if (state.day % PROGRESSION.DAYS_PER_YEAR < DAYS_PER_MONTH) NOMAD_ARMS.reenable({ state, arkship }) // on_yearly_pulse_country arkship.1022
		syncYard({ state, arkship }) // M37b
		if (arkship.disabled) continue // M37b a disabled arkship neither harvests nor travels
		if (arkship.harvestBody >= 0) {
			arkship.harvestDone += DAYS_PER_MONTH
			if (arkship.harvestDone >= NOMAD_HARVEST.actionDays({ state, empire: arkship.empire })) {
				NOMAD_CONTRACTS.complete({ state, arkship, gained: NOMAD_HARVEST.finish({ state, arkship, body: arkship.harvestBody }) }) // M38
				arkship.harvestBody = -1
				arkship.harvestDone = 0
				arkship.idleSince = state.day
			}
		}
		if (arkship.destination >= 0 && state.day >= arkship.arriveDay) NOMAD_RELOCATE.to({ state, arkship, system: arkship.destination })
	}
	stationUpkeep({ state })
	NOMAD_STATIONS.month({ state })
	NOMAD_STOCKPILE.month({ state })
	NOMAD_RESERVES.month({ state })
	NOMAD_ECONOMY.month({ state }) // situation_nomad_economy
	NOMAD_ACTIONS.month({ state })
	NOMAD_RECOVERY.month({ state })
	NOMAD_CONTRACTS.month({ state }) // M38
	NOMAD_ORDERS.advance({ state })
	finishBuilds({ state }) // M37b
}

function firepower({ arkship }: { arkship: Arkship }): Record<string, number> {
	const found: Record<string, number> = {}
	for (const id of arkship.modules) {
		const row = TABLE.arkshipModules.find((module) => module.id === id)
		if (row !== undefined && row.weaponLine !== "") found[`${row.weaponLine}:${row.weaponSize}`] = (found[`${row.weaponLine}:${row.weaponSize}`] ?? 0) + row.weaponCount
	}
	return found
}

export const NOMADS = { place, month, arkshipOf, isNomad, firepower, ARKSHIP_SPEED, levelFor: NOMAD_LAUNCH.levelFor }
