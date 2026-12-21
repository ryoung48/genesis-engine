import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import { NOMAD_LANES } from "@/model/starreach/nomads/lanes"
import { NOMAD_RELOCATE } from "@/model/starreach/nomads/relocate"
import type { BenefitParams, DropParams, EmpireParams, ExpelParams, ExpelSideParams, FlagKeyParams, OpenParams, PairParams, SeizeArkParams, SeizeParams, SideParams, StockParams, SystemChoiceParams, SystemParams, PickSystemParams, TermsParams, TrespassParams } from "@/model/starreach/nomads/raids/types"
import { STATE } from "@/model/starreach/state"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const SEIZED_DAYS = 30 // common/scripted_effects/nomads_effects.txt:3146 set_timed_fleet_flag nomad_raid_recently_seized days = 30
const EXPELLED_DAYS = 3600 // nomads_effects.txt:3359 set_timed_country_flag expelled_from_<owner> years = 10, "should match the TRUCE_YEARS define"

function nomadic({ state, empire }: EmpireParams): boolean {
	return state.governments[empire]?.nomadic === true
}

function pact({ state, a, b }: PairParams): boolean {
	return RELATIONS.holds({ state, kind: "waystation", from: a, to: b }) || RELATIONS.holds({ state, kind: "waystation", from: b, to: a })
}

function benefits({ state, empire, nomad }: BenefitParams): boolean {
	if (empire === nomad || pact({ state, a: empire, b: nomad }) || FEDERATIONS.of({ state, empire })?.members.includes(nomad) === true) return true // scripted_triggers/09_scripted_triggers_nomads.txt:126-135
	const own = SUBJECT_RECORDS.overlordOf({ state, subject: empire })
	const theirs = SUBJECT_RECORDS.overlordOf({ state, subject: nomad })
	if (theirs === empire) return true // is_overlord_to = NOMAD
	if (own !== SUBJECT_RECORDS.NO_OVERLORD && (own === nomad || own === theirs)) return true // :135-145
	const { community } = state
	return community.members.includes(empire) && community.members.includes(nomad) && (community.emperor.empire === empire || community.emperor.empire === nomad) // :146-156
}

function sharedPact({ state, a, b }: PairParams): boolean {
	for (let other = 0; other < state.galaxy.homes.length; other++) if (pact({ state, a: other, b: a }) && pact({ state, a: other, b })) return true
	return false
}

function stationSystems({ state, empire }: EmpireParams): number[] {
	return state.actors.nomads.waystations.filter((station) => station.empire === empire).map((station) => station.system)
}

function networksBorder({ state, a, b }: PairParams): boolean {
	const theirs = new Set(stationSystems({ state, empire: b }))
	return stationSystems({ state, empire: a }).some((system) => NOMAD_LANES.neighbors({ state, system }).some((other) => theirs.has(other)))
}

function arkshipsTogether({ state, a, b }: PairParams): boolean {
	const { arkships } = state.actors.nomads
	return arkships.some((one) => one.empire === a && arkships.some((other) => other.empire === b && other.system === one.system))
}

function raidOpen({ state, attacker, defender }: OpenParams): boolean {
	if (!nomadic({ state, empire: attacker }) || !nomadic({ state, empire: defender })) return false
	if (benefits({ state, empire: attacker, nomad: defender }) || sharedPact({ state, a: attacker, b: defender })) return false // cb_nomad_raid potential, 07_nomads_casus_belli.txt:1-18
	return arkshipsTogether({ state, a: attacker, b: defender }) || networksBorder({ state, a: attacker, b: defender }) || networksBorder({ state, a: defender, b: attacker }) // is_valid, :19-52
}

function trespassing({ state, owner, nomad }: TrespassParams): boolean {
	return NOMAD_CONTRACT_SHARED.flagged({ state, system: -1, flag: `trespassing:${owner}:${nomad}` })
}

function expelOpen({ state, attacker, defender }: OpenParams): boolean {
	if (!nomadic({ state, empire: defender }) || nomadic({ state, empire: attacker })) return false
	if (benefits({ state, empire: attacker, nomad: defender }) || sharedPact({ state, a: attacker, b: defender })) return false // cb_expel_nomads potential, :71-86
	if (state.actors.nomads.waystations.some((station) => station.empire === defender && state.galaxy.systemOwner[station.system] === attacker)) return true // is_valid: an owned non-primary starbase in space owned by root
	if (!RELATIONS.holds({ state, kind: "closed-borders", from: attacker, to: defender })) return false // has_closed_borders = from
	const inside = state.actors.nomads.arkships.some((arkship) => arkship.empire === defender && state.galaxy.systemOwner[arkship.system] === attacker) || state.fleets.fleets.some((fleet) => fleet.empire === defender && state.galaxy.systemOwner[fleet.system] === attacker)
	return inside || trespassing({ state, owner: attacker, nomad: defender }) // a fleet of from in a system within border, or nomad_trespassing@from
}

function flaggedSeized({ state, key }: FlagKeyParams): boolean {
	return NOMAD_CONTRACT_SHARED.flagged({ state, system: -1, flag: key })
}

function markSeized({ state, key }: FlagKeyParams): void {
	state.actors.nomads.flags.push({ flag: key, system: -1, until: state.day + SEIZED_DAYS })
}

function drop({ state, contract }: DropParams): void {
	NOMAD_CONTRACT_SHARED.bump({ state, kind: contract.kind, key: "lapsed" })
	state.actors.nomads.contracts = state.actors.nomads.contracts.filter((entry) => entry !== contract)
	state.actors.nomads.stats.contractsLapsed += 1
}

function seizeArk({ state, raider, arkship }: SeizeArkParams): void {
	for (const contract of state.actors.nomads.contracts.filter((entry) => entry.carrier === arkship.id)) drop({ state, contract })
	arkship.empire = raider
	arkship.harvestBody = -1
	arkship.harvestDone = 0
	arkship.order = null
	const colony = state.colonies.find((entry) => entry.body === arkship.body)
	if (colony !== undefined) colony.empire = raider
	state.worlds.bodies.homeEmpire[arkship.body] = raider
}

function seizeArks({ state, raider, defender }: SeizeParams): void {
	for (const arkship of state.actors.nomads.arkships.filter((entry) => entry.empire === defender && entry.disabled)) {
		const key = `seized:ark:${arkship.id}`
		if (flaggedSeized({ state, key })) continue
		seizeArk({ state, raider, arkship }) // nomad_raid_seize_ark_effect, :3127-3149: a disabled arkship of the defender changes owner with its colony and pops
		markSeized({ state, key })
	}
}

function seizeStations({ state, raider, defender }: SeizeParams): void {
	for (const station of state.actors.nomads.waystations.filter((entry) => entry.empire === defender && entry.disabled)) {
		const key = `seized:station:${station.id}`
		if (flaggedSeized({ state, key })) continue
		station.empire = raider // nomad_raid_seize_disabled_waystations_effect, :3151-3171
		markSeized({ state, key })
	}
}

function loot({ state, raider, defender }: SeizeParams): void {
	const stations = state.actors.nomads.waystations.filter((entry) => entry.empire === defender)
	const mine = new Set(stationSystems({ state, empire: raider }))
	const flagged = new Set<number>(stations.filter((station) => NOMAD_LANES.neighbors({ state, system: station.system }).some((other) => mine.has(other))).map((station) => station.system)) // step 1: the defender's stations bordering the raider's network
	let grown = true
	while (grown) {
		grown = false
		for (const station of stations) {
			if (flagged.has(station.system) || !NOMAD_LANES.neighbors({ state, system: station.system }).some((other) => flagged.has(other))) continue
			flagged.add(station.system)
			grown = true
		}
	}
	for (const station of stations) if (flagged.has(station.system)) station.empire = raider // step 3
}

function addStock({ state, owner, station }: StockParams): void {
	const stock = state.stockpiles[owner]!.resources as Record<string, number>
	for (const [resource, amount] of Object.entries(station.stockpile)) if (stock[resource] !== undefined) stock[resource] += amount
}

function admittingNeighbors({ state, owner, defender, system }: SystemChoiceParams & { system: number }): number[] {
	return NOMAD_LANES.neighbors({ state, system }).filter((other) => {
		const holder = state.galaxy.systemOwner[other]!
		return holder !== -1 && holder !== owner && !RELATIONS.atWar({ state, a: holder, b: defender }) && !RELATIONS.holds({ state, kind: "closed-borders", from: holder, to: defender }) // has_access_fleet, owner not at war with the defender
	})
}

function unownedNeighbors({ state, system }: SystemParams): number[] {
	return NOMAD_LANES.neighbors({ state, system }).filter((other) => state.galaxy.systemOwner[other] === -1)
}

function pickFrom({ state, systems, neighbors }: PickSystemParams): number {
	const border = systems.filter((system) => neighbors(system).length > 0)
	if (border.length === 0) return -1
	const rng = STATE.rng({ state })
	const system = border[Math.floor(rng.random() * border.length)]!
	const choices = neighbors(system)
	return choices[Math.floor(rng.random() * choices.length)]!
}

function expulsionSystem({ state, owner, defender }: SystemChoiceParams): number {
	const inside: number[] = []
	state.galaxy.systemOwner.forEach((entry, system) => {
		if (entry === owner) inside.push(system)
	})
	const admitted = pickFrom({ state, systems: inside, neighbors: (system) => admittingNeighbors({ state, owner, defender, system }) }) // random_system_within_border then random_neighbor_system, nomads_effects.txt:3239-3255
	if (admitted >= 0) return admitted
	return pickFrom({ state, systems: inside, neighbors: (system) => unownedNeighbors({ state, system }) }) // safety net :3227-3238
}

function expel({ state, owner, defender, takeStockpile }: ExpelParams): void {
	const { nomads } = state.actors
	for (const station of nomads.waystations.filter((entry) => entry.empire === defender && state.galaxy.systemOwner[entry.system] === owner)) { // expel_nomads_destroy_waystation(_and_take_stockpile)_effect, :3205-3380
		if (takeStockpile) addStock({ state, owner, station })
		nomads.waystations = nomads.waystations.filter((entry) => entry !== station)
	}
	const target = expulsionSystem({ state, owner, defender })
	if (target >= 0) {
		for (const arkship of nomads.arkships.filter((entry) => entry.empire === defender && state.galaxy.systemOwner[entry.system] === owner)) NOMAD_RELOCATE.to({ state, arkship, system: target })
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === defender && state.galaxy.systemOwner[entry.system] === owner)) NOMAD_RELOCATE.fleet({ fleet, system: target })
	}
	nomads.flags.push({ flag: `expelled:${owner}:${defender}`, system: -1, until: state.day + EXPELLED_DAYS })
}

function expelled({ state, owner, nomad }: TrespassParams): boolean {
	return NOMAD_CONTRACT_SHARED.flagged({ state, system: -1, flag: `expelled:${owner}:${nomad}` })
}

function secondaries({ state, war, side }: SideParams): number[] {
	const main = WAR_RECORDS.leaderOf({ war, side })
	return WAR_RECORDS.members({ war, side }).filter((empire) => empire !== main && nomadic({ state, empire }))
}

function raidAccepted({ state, war, side }: SideParams): void {
	const raider = WAR_RECORDS.leaderOf({ war, side })
	const loser = WAR_RECORDS.opposite(side)
	for (const defender of [WAR_RECORDS.leaderOf({ war, side: loser }), ...secondaries({ state, war, side: loser })]) {
		seizeArks({ state, raider, defender }) // wg_nomad_raid on_accept, 07_nomad_war_goals.txt:30-57
		loot({ state, raider, defender })
		seizeStations({ state, raider, defender })
	}
}

function raidStatusQuo({ state, war, side }: SideParams): void {
	const raider = WAR_RECORDS.leaderOf({ war, side })
	const loser = WAR_RECORDS.opposite(side)
	for (const defender of [WAR_RECORDS.leaderOf({ war, side: loser }), ...secondaries({ state, war, side: loser })]) seizeStations({ state, raider, defender }) // on_status_quo, :59-80
}

function expelSide({ state, war, side, takeStockpile }: ExpelSideParams): void {
	const owner = WAR_RECORDS.leaderOf({ war, side })
	if (nomadic({ state, empire: owner })) return
	const defender = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(side) })
	expel({ state, owner, defender, takeStockpile }) // wg_expel_nomads on_accept / on_status_quo, :239-345
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: owner })) if (!nomadic({ state, empire: record.subject })) expel({ state, owner: record.subject, defender, takeStockpile })
}

function apply({ state, war, winner }: TermsParams): void {
	for (const side of ["attackers", "defenders"] as const) {
		const goal = WAR_RECORDS.goalOf({ war, side })
		if (goal === "nomad-raid") {
			if (winner === side) raidAccepted({ state, war, side })
			else if (winner === null) raidStatusQuo({ state, war, side })
		} else if (goal === "expel-nomads") {
			if (winner === side) expelSide({ state, war, side, takeStockpile: true })
			else if (winner === null) expelSide({ state, war, side, takeStockpile: false })
		}
	}
}

export const NOMAD_RAIDS = { raidOpen, expelOpen, apply, expelled }
