import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { AdoptParams, BuildParams, CarryParams, ContractRef, FleetRef, LendParams, OpinionParams, PowerParams, RecallParams, TrustPriceParams, Unit } from "@/model/starreach/actors/enclaves/mercenaries/types"
import type { Contract, ContractShip, EmpireRef, EnclaveRef, EnclaveRejection, StateRef } from "@/model/starreach/actors/enclaves/types"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.enclaves()
const C = TABLE.constants[0]
const FOUNDING = TABLE.founding
const MAX_TRUST = TABLES.diplomacy().constants[0].maxTrust
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const BUILD_GUARD = 500

function idle({ state, enclave }: EnclaveRef): Fleet[] {
	return state.fleets.fleets.filter((fleet) => fleet.empire === enclave && fleet.role === "military")
}

function powerOf({ state, fleet }: PowerParams): number {
	return FLEET_POWER.of({ state, fleet })
}

function discounted({ state, empire, enclave, base, factor }: TrustPriceParams): number {
	return base * (1 - (factor * TRUST.of({ state, holder: enclave, target: empire })) / MAX_TRUST)
}

function price({ state, empire, enclave, fleet }: FleetRef): number {
	return discounted({ state, empire, enclave, base: powerOf({ state, fleet }) * C.powerToPrice, factor: C.trustPriceFactor })
}

function extensionPrice({ state, empire, contract }: ContractRef): number {
	return discounted({ state, empire, enclave: contract.enclave, base: contract.power * C.prolongPowerToPrice, factor: C.prolongTrustPriceFactor })
}

function trusted({ state, empire, enclave, threshold }: OpinionParams): boolean {
	return OPINION.of({ state, holder: enclave, target: empire }) >= threshold
}

function checkHire({ state, empire, enclave, fleet }: FleetRef): EnclaveRejection | null {
	if (fleet.empire !== enclave) return "fleet-hired"
	if (fleet.role !== "military") return "unknown-fleet"
	if (!trusted({ state, empire, enclave, threshold: C.trustThreshold })) return "low-trust"
	return state.stockpiles[empire]!.resources.energy >= C.canAffordFactor * price({ state, empire, enclave, fleet }) ? null : "unaffordable"
}

function checkExtend({ state, empire, contract }: ContractRef): EnclaveRejection | null {
	if (contract.renter !== empire) return "not-renter"
	if (contract.until - state.day > C.prolongWindowDays) return "too-early"
	if (!trusted({ state, empire, enclave: contract.enclave, threshold: C.prolongTrustThreshold })) return "low-trust"
	return state.stockpiles[empire]!.resources.energy >= C.canAffordFactor * extensionPrice({ state, empire, contract }) ? null : "unaffordable"
}

function carry({ state, fleet, to, adjust }: CarryParams): ContractShip[] {
	const owner = fleet.empire
	const held = state.designs[to]!.designs
	const copies = new Map<number, number>()
	return fleet.ships.map((ship) => {
		const original = ship.design
		if (!copies.has(original)) {
			const source = state.designs[owner]!.designs[original]!
			held.push({ ...source, id: held.length, stats: adjust(source.stats) })
			copies.set(original, held.length - 1)
		}
		ship.design = copies.get(original)!
		return { ship: ship.id, design: original }
	})
}

function lend({ state, fleet, renter }: LendParams): ContractShip[] {
	return carry({
		state,
		fleet,
		to: renter,
		adjust: (stats) => ({ ...stats, navalSize: stats.navalSize * (1 + C.navalCapUsageMult), upkeepEnergy: stats.upkeepEnergy * (1 + C.energyUpkeepMult) }),
	})
}

function adopt({ state, fleet, enclave }: AdoptParams): void {
	const founder = fleet.empire
	carry({ state, fleet, to: enclave, adjust: (stats) => stats })
	fleet.empire = enclave
	SHIPS.refreshUpkeep({ state, empire: founder })
	SHIPS.refreshUpkeep({ state, empire: enclave })
}

function delayed({ state, enclave }: EnclaveRef): boolean {
	const founded = state.actors.enclaves.founded.find((entry) => entry.enclave === enclave)
	return founded !== undefined && state.day < founded.day + FOUNDING.hireDelayDays
}

function hire({ state, empire, enclave, fleet }: FleetRef): void {
	const paid = price({ state, empire, enclave, fleet })
	const power = powerOf({ state, fleet })
	state.stockpiles[empire]!.resources.energy -= paid
	state.stockpiles[enclave]!.resources.energy += paid
	const ships = lend({ state, fleet, renter: empire })
	fleet.empire = empire
	state.actors.enclaves.contracts.push({ id: state.actors.enclaves.nextContract, enclave, renter: empire, until: state.day + C.rentDays, power, ships })
	state.actors.enclaves.nextContract += 1
	SHIPS.refreshUpkeep({ state, empire })
	SHIPS.refreshUpkeep({ state, empire: enclave })
}

function extend({ state, empire, contract }: ContractRef): void {
	const paid = extensionPrice({ state, empire, contract })
	state.stockpiles[empire]!.resources.energy -= paid
	state.stockpiles[contract.enclave]!.resources.energy += paid
	contract.until += C.prolongDays
}

function recall({ state, contract }: RecallParams): void {
	const originals = new Map(contract.ships.map((entry) => [entry.ship, entry.design]))
	const returning: Ship[] = []
	for (const fleet of [...state.fleets.fleets]) {
		if (fleet.empire !== contract.renter) continue
		const leaving = fleet.ships.filter((ship) => originals.has(ship.id))
		if (leaving.length === 0) continue
		fleet.ships = fleet.ships.filter((ship) => !originals.has(ship.id))
		if (fleet.ships.length === 0) FLEETS.remove({ state, fleet })
		for (const ship of leaving) ship.design = originals.get(ship.id)!
		returning.push(...leaving)
	}
	if (returning.length > 0) FLEETS.spawn({ state, empire: contract.enclave, system: state.galaxy.homes[contract.enclave]!, role: "military", ships: returning })
	SHIPS.refreshUpkeep({ state, empire: contract.renter })
	SHIPS.refreshUpkeep({ state, empire: contract.enclave })
}

function expire({ state }: StateRef): void {
	const { enclaves } = state.actors
	for (const contract of enclaves.contracts.filter((entry) => entry.until <= state.day)) recall({ state, contract })
	enclaves.contracts = enclaves.contracts.filter((contract) => contract.until > state.day)
}

function meanPower({ state }: StateRef): number {
	const regular = [...Array(state.galaxy.homes.length).keys()].filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire))
	return regular.reduce((total, empire) => total + FLEET_POWER.ofEmpire({ state, empire }), 0) / Math.max(1, regular.length)
}

function units({ state, enclave }: EnclaveRef): Unit[] {
	return TABLE.hulls
		.map((row) => ({ row, design: SHIPS.currentDesign({ state, empire: enclave, kind: row.id }) }))
		.filter((entry) => entry.design >= 0)
		.map((entry) => ({ ...entry, power: FLEET_POWER.ofShips({ state, empire: enclave, ships: [SHIPS.create({ state, empire: enclave, kind: entry.row.id, design: entry.design })] }) }))
}

function build({ state, enclave, share }: BuildParams): void {
	const rng = STATE.rng({ state })
	const options = units({ state, enclave })
	const target = share * meanPower({ state })
	const ships: Ship[] = []
	let power = 0
	for (let guard = 0; guard < BUILD_GUARD; guard++) {
		const fits = options.filter((entry) => entry.power <= target - power)
		const open = fits.length > 0 || ships.length > 0 ? fits : [options.reduce((least, entry) => (entry.power < least.power ? entry : least))]
		const pick = rng.weightedChoice(open.map((entry) => ({ v: entry, w: entry.row.weight })))
		if (pick === undefined) break
		ships.push(SHIPS.create({ state, empire: enclave, kind: pick.row.id, design: pick.design }))
		power += pick.power
	}
	if (ships.length === 0) return
	FLEETS.spawn({ state, empire: enclave, system: state.galaxy.homes[enclave]!, role: "military", ships })
	SHIPS.refreshUpkeep({ state, empire: enclave })
}

function rebuild({ state }: StateRef): void {
	for (const record of ACTOR_ROSTER.ofKind({ state, kind: "enclave" })) {
		const held = idle({ state, enclave: record.empire }).length
		if (record.type !== "mercenary" || state.day < record.nextDay || held >= C.offerShares.length) continue
		build({ state, enclave: record.empire, share: C.offerShares[held]! })
		record.nextDay = state.day + C.rebuildMonths * DAYS_PER_MONTH
	}
}

function month({ state }: StateRef): void {
	expire({ state })
	rebuild({ state })
}

function openContracts({ state, empire }: EmpireRef): Contract[] {
	return state.actors.enclaves.contracts.filter((contract) => contract.renter === empire)
}

export const MERCENARIES = { idle, powerOf, price, extensionPrice, trusted, delayed, checkHire, checkExtend, hire, extend, adopt, month, openContracts }
