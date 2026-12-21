import { NOMADS } from "@/model/starreach/nomads"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { Command } from "@/model/starreach/commands/types"
import type { ConduitRef, DesignRef, LocatedShip, PickRef, SpawnRef, SystemRef, Targets } from "@/model/starreach/crisis-paths/hyperthermia/conduits/types"
import { HYPERTHERMIA_CHANGES } from "@/model/starreach/crisis-paths/hyperthermia/changes"
import { DESIGNER } from "@/model/starreach/designs"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SITUATION } from "@/model/starreach/situations"
import type { Predicate } from "@/model/starreach/tables/types"

const CONDUIT_HP = 7500 // common/scripted_variables/09_scripted_variables_infernals.txt:33 @inf_conduit_hp
const CONDUIT_ARMOR = 3500 // :34 @inf_conduit_a
const CONDUIT_SHIELD = 3500 // :35 @inf_conduit_s
const CONDUIT_SPEED = 175 // :36 @inf_conduit_speed
const SHIP_DAMAGE = 50 // :37 @inf_conduit_ship_damage
const LENS_FLARE_PER_TICK = (750 + 1750) / 2 / 120 // component_templates/weapon_components.csv LENS_FLARE_BEAM min_damage 750, max_damage 1750, cooldown 120
const CONDUIT_DAMAGE_MULT = 1.25 // ship_sizes/28_infernals_ships.txt entropy_conduit ship_weapon_damage 0.25
const CONDUIT_FIRE_RATE = 0.15 // same, ship_fire_rate_mult
const STATION_DAMAGE_MULT = 1.5 // conduit_station ship_weapon_damage 0.50
const STATION_FIRE_RATE = 0.5 // conduit_station ship_fire_rate_mult
const TARGET_DAYS = 180 // events/infernals_crisis_events.txt:1620 set_timed_star_flag conduit_target days = 180
const TERRAFORM_PROGRESS = 100 // engine unit of a terraform process, not in the files (Needs approval)
const TERRAFORM_SPEED = 0.5 // common/defines/00_defines.txt:1738 ENTROPY_COUNDUITS_TERRAFORM_SPEED, per day
const TERRAFORM_DAYS = TERRAFORM_PROGRESS / TERRAFORM_SPEED
const MONTH_DAYS = 30
const SOLARFLARE = "menace_perk:menp_hyperthermia_solarflare" // infernals_effects.txt:259
const CORONAL = "menace_perk:menp_hyperthermia_coronal" // infernals_crisis_events.txt:1698
const CRITICAL_MASS = "menace_perk:menp_hyperthermia_critical_mass" // :1720
const CRITICAL_SHARE = 0.2 // common/script_values/00_script_values.txt:3274 gh_critical_mass_value mult over num_galaxy_systems, rounded
const COLONY_DAMAGE = 2 // common/scripted_variables/09_scripted_variables_infernals.txt:38 @inf_conduit_col_damage
const BUFF_ID = "crisis-conduit-buff" // common/static_modifiers/24_static_modifiers_infernals.txt:58-63
const BUFF_DAYS = 31 // events/infernals_crisis_events.txt:1349 days = 31
const INFERNAL: Predicate = { op: "species-class", value: "infernal" }
const NO_STAR_CLASS = new Set(["black-hole"]) // star_classes/00_star_classes.txt:172 can_be_crisis_terraformed = no (the rift star has no model class)
const BLOCKING_SITES = /^(dyson-gun|catapult)-/ // scripted_triggers/08_scripted_triggers_infernals.txt:56-57 dyson_sphere_built, quantum_catapult_built

function designOf({ state, empire, kind }: DesignRef): number {
	const ship = kind === "station" ? "conduit-station" : "entropy-conduit"
	const known = state.actors.classes.find((entry) => entry.empire === empire && entry.ship === ship)
	if (known !== undefined) return known.design
	const station = kind === "station"
	const design = DESIGNER.fixed({
		state,
		empire,
		hull: "battleship",
		stats: { hull: CONDUIT_HP, armor: CONDUIT_ARMOR, shield: CONDUIT_SHIELD, speed: station ? 0 : CONDUIT_SPEED, navalSize: 0, damagePerTick: LENS_FLARE_PER_TICK * (station ? STATION_DAMAGE_MULT : CONDUIT_DAMAGE_MULT), fireRate: station ? STATION_FIRE_RATE : CONDUIT_FIRE_RATE },
	})
	state.actors.classes.push({ empire, ship, design })
	return design
}

function locate({ state, ship }: { state: ConduitRef["state"]; ship: number }): LocatedShip | undefined {
	for (const fleet of state.fleets.fleets) {
		const found = fleet.ships.find((entry) => entry.id === ship)
		if (found !== undefined) return { fleet, ship: found }
	}
	return undefined
}

function crucibleSystem({ state, record }: ConduitRef): number {
	const site = state.megastructures.sites.find((entry) => entry.empire === record.empire && entry.stage.startsWith("galactic-crucible"))
	return site === undefined ? -1 : site.system
}

function targeted({ record, system, day }: { record: ConduitRef["record"]; system: number; day: number }): boolean {
	return record.hyper.targets.some((entry) => entry.system === system && entry.until > day)
}

function isTarget({ state, record, system }: SystemRef): boolean {
	if (NO_STAR_CLASS.has(state.worlds.systems.starClass[system]!) || targeted({ record, system, day: state.day })) return false
	if (record.hyper.conduits.some((entry) => entry.target === system)) return false
	return !state.megastructures.sites.some((site) => site.system === system && BLOCKING_SITES.test(site.stage))
}

function holds({ state, record, system }: SystemRef): boolean {
	if (NOMADS.isNomad({ state, empire: record.empire })) return state.actors.nomads.waystations.some((station) => station.empire === record.empire && station.system === system) // infernals_effects.txt:243-250, events/infernals_crisis_events.txt:1323-1337 a nomadic holder counts its waystation ships
	return state.galaxy.systemOwner[system] === record.empire
}

function within({ state, record }: ConduitRef): number[] {
	if (NOMADS.isNomad({ state, empire: record.empire })) return [...new Set(state.actors.nomads.waystations.filter((station) => station.empire === record.empire).map((station) => station.system))].sort((a, b) => a - b)
	const owned: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === record.empire) owned.push(system)
	})
	return owned
}

function neighborsOf({ state, system }: { state: ConduitRef["state"]; system: number }): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

function pick({ state, rows, key }: PickRef): number {
	return rows.length === 0 ? -1 : rows[EVENT_ROLLS.rng({ state, key }).randint(0, rows.length - 1)]!
}

function hostileTargets({ state, record }: ConduitRef): number[] {
	const found = new Set<number>()
	for (const system of within({ state, record })) {
		for (const next of neighborsOf({ state, system })) {
			const owner = state.galaxy.systemOwner[next]!
			if (owner >= 0 && owner !== record.empire && RELATIONS.atWar({ state, a: record.empire, b: owner }) && isTarget({ state, record, system: next })) found.add(next)
		}
	}
	return [...found].sort((a, b) => a - b)
}

function findTargets({ state, record }: ConduitRef): Targets { // infernals_effects.txt:243-330 hyperthermia_target_effect (the nomadic branch uses waystation ships)
	const friendly = pick({ state, rows: within({ state, record }).filter((system) => isTarget({ state, record, system })), key: `hyperthermia:friendly:${state.day}` })
	if (friendly >= 0 || FLAGS.value({ state, empire: record.empire, flag: SOLARFLARE }) === 0) return { friendly, hostile: -1 }
	return { friendly, hostile: pick({ state, rows: hostileTargets({ state, record }), key: `hyperthermia:hostile:${state.day}` }) }
}

function launch({ state, record, target, hostile }: SpawnRef): void { // infernals_effects.txt:383-461 set_friendly_conduit_spawn, set_hostile_conduit_spawn
	const origin = crucibleSystem({ state, record })
	if (origin < 0) return
	const ship = SHIPS.create({ state, empire: record.empire, kind: "battleship", design: designOf({ state, empire: record.empire, kind: "conduit" }) })
	const fleet = FLEETS.spawn({ state, empire: record.empire, system: origin, role: "military", ships: [ship] })
	SHIPS.refreshUpkeep({ state, empire: record.empire })
	record.hyper.targets.push({ system: target, until: state.day + TARGET_DAYS })
	record.hyper.conduits.push({ ship: ship.id, target, mode: "moving", progress: 0, hostile })
	record.hyper.spawned += 1
	if (fleet.system !== target && FLEETS.travelDays({ state, from: fleet.system, to: target, speed: CONDUIT_SPEED }) >= 0) FLEETS.order({ state, fleet, stops: [target] })
}

function spawn({ state, record }: ConduitRef): void { // events/infernals_crisis_events.txt:1608-1640 infernals.2004
	record.hyper.targets = record.hyper.targets.filter((entry) => entry.until > state.day)
	const { friendly, hostile } = findTargets({ state, record })
	if (friendly >= 0) launch({ state, record, target: friendly, hostile: false })
	else if (hostile >= 0) launch({ state, record, target: hostile, hostile: true })
	else record.hyper.stopped = true
	if (friendly >= 0 || hostile >= 0) record.hyper.stopped = false
}

function separate({ state, located }: { state: ConduitRef["state"]; located: LocatedShip }): LocatedShip {
	if (located.fleet.ships.length === 1) return located
	const command: Command = { kind: "split-fleet", empire: located.fleet.empire, fleet: located.fleet.id, ships: [located.ship.id] }
	if (COMMANDS.validate({ state, command }).accepted) COMMANDS.apply({ state, command })
	return locate({ state, ship: located.ship.id }) ?? located
}

function becomeStation({ state, record, located }: ConduitRef & { located: LocatedShip }): void {
	SHIPS.reform({ state, empire: record.empire, ship: located.ship, kind: "battleship", design: designOf({ state, empire: record.empire, kind: "station" }) })
	located.fleet.route = []
	located.fleet.travelLeft = 0
	located.fleet.flight = null
}

function advance({ state, record }: ConduitRef): void {
	const alive = []
	for (const entry of record.hyper.conduits) {
		const found = locate({ state, ship: entry.ship })
		if (found === undefined) {
			record.hyper.killed += 1
			continue
		}
		alive.push(entry)
		const located = separate({ state, located: found })
		if (entry.mode === "station") continue
		const { fleet } = located
		const there = fleet.system === entry.target && fleet.travelLeft === 0
		const controller = state.galaxy.systemOwner[entry.target]!
		if (there && controller >= 0 && controller !== record.empire) { // infernals.2003 (on_system_controller_changed): a controller without the perk stops the terraform process and resets its progress
			entry.progress = 0
			continue
		}
		if (there) {
			entry.mode = "terraform"
			entry.progress += MONTH_DAYS
		} else {
			entry.mode = "moving"
			if (FLEETS.travelDays({ state, from: fleet.system, to: entry.target, speed: CONDUIT_SPEED }) >= 0 && (fleet.route.length === 0 || fleet.route[fleet.route.length - 1]!.system !== entry.target)) FLEETS.order({ state, fleet, stops: [entry.target] })
		}
		if (entry.mode === "terraform" && entry.progress >= TERRAFORM_DAYS) {
			HYPERTHERMIA_CHANGES.igniteConduitStar({ state, record, system: entry.target })
			becomeStation({ state, record, located })
			entry.mode = "station"
		}
	}
	record.hyper.conduits = alive
}

function stationed({ record, system }: { record: ConduitRef["record"]; system: number }): boolean {
	return record.hyper.conduits.some((entry) => entry.target === system)
}

function markCore({ state, record }: ConduitRef): void {
	for (const core of record.hyper.core) core.conduit = holds({ state, record, system: core.system }) && stationed({ record, system: core.system }) && locateAt({ state, record, system: core.system })
}

function locateAt({ state, record, system }: SystemRef): boolean {
	return record.hyper.conduits.some((entry) => entry.target === system && locate({ state, ship: entry.ship })?.fleet.system === system)
}

function damage({ state, record }: ConduitRef): void { // events/infernals_crisis_events.txt:1690-1730 infernals.2020: stations hit hostile ships in their system for 50 armor and 50 shield a month
	if (FLAGS.value({ state, empire: record.empire, flag: CORONAL }) === 0) return
	for (const entry of record.hyper.conduits) {
		if (entry.mode !== "station") continue
		const located = locate({ state, ship: entry.ship })
		if (located === undefined) continue
		for (const fleet of state.fleets.fleets) {
			if (fleet.system !== located.fleet.system || !RELATIONS.atWar({ state, a: record.empire, b: fleet.empire })) continue
			for (const ship of fleet.ships) {
				ship.layers.armor = Math.max(0, ship.layers.armor - SHIP_DAMAGE)
				ship.layers.shield = Math.max(0, ship.layers.shield - SHIP_DAMAGE)
			}
		}
		if (criticalMass({ state, record })) scorch({ state, record, system: located.fleet.system })
	}
}

function criticalMass({ state, record }: ConduitRef): boolean { // events/infernals_crisis_events.txt:1708-1722
	if (FLAGS.value({ state, empire: record.empire, flag: CRITICAL_MASS }) === 0) return false
	return within({ state, record }).length >= Math.round(state.galaxy.systemCount * CRITICAL_SHARE)
}

function scorch({ state, record, system }: SystemRef): void { // :1723-1746 every_system_planet_colony of an empire that is neither infernal nor the holder
	const rng = EVENT_ROLLS.rng({ state, key: `hyperthermia:scorch:${system}:${state.day}` })
	for (const colony of state.colonies.filter((entry) => entry.system === system && entry.empire !== record.empire)) {
		if (CONDITIONS.evaluate({ predicate: INFERNAL, context: SITUATION.context({ state, empire: colony.empire }) })) continue
		DEVASTATION.add({ state, colony: colony.id, amount: COLONY_DAMAGE })
		const groups = colony.groups.filter((group) => group.count > 0)
		if (groups.length > 0) groups[rng.randint(0, groups.length - 1)]!.count -= 1 // kill_pop_group amount = 100 is one pop
	}
}

function buff({ state, record }: ConduitRef): void { // :1344-1353 every_owned_colony in a system with a conduit gets crisis_conduit_buff for 31 days
	const systems = new Set<number>()
	for (const entry of record.hyper.conduits) {
		const found = locate({ state, ship: entry.ship })
		if (found !== undefined) systems.add(found.fleet.system)
	}
	for (const colony of state.colonies.filter((entry) => entry.empire === record.empire && systems.has(entry.system))) {
		const sector = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
		if (sector === undefined) continue
		sector.modifiers = sector.modifiers.filter((entry) => entry.id !== BUFF_ID)
		sector.modifiers.push({ id: BUFF_ID, expires: state.day + BUFF_DAYS })
	}
}

function month({ state, record }: ConduitRef): void {
	advance({ state, record })
	markCore({ state, record })
	buff({ state, record })
	damage({ state, record })
	if (record.hyper.stopped) spawn({ state, record })
}

export const CONDUITS = { spawn, month }
