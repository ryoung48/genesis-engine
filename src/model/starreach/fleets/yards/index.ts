import { BIO_SET } from "@/model/starreach/bio-ships/set" // M35
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { DESIGNER } from "@/model/starreach/designs"
import { FLAGS } from "@/model/starreach/flags"
import { CAPITAL_YARDS } from "@/model/starreach/fleets/capital-yards" // M32
import { FLEETS } from "@/model/starreach/fleets"
import { OFFSPRING } from "@/model/starreach/offspring"
import { REANIMATED } from "@/model/starreach/reanimated"
import { HULL_LIMITS } from "@/model/starreach/fleets/hull-limits"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Ship, ShipKind, ShipSpec } from "@/model/starreach/fleets/ships/types"
import type { FleetRole } from "@/model/starreach/fleets/types"
import type { HullId } from "@/model/starreach/tables/types"
import type {
	AffordParams,
	KindParams,
	QueuedParams,
	ReanimatedParams,
	ShipListParams,
	StartingFleetRef,
	SpecOfParams,
	StartingFleetParams,
	LaunchParams,
	YardOfParams,
	YardParams,
	YardRef,
	YardResult,
} from "@/model/starreach/fleets/yards/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const QUEUE_LIMIT = 5
const STARTING_SHIPS: readonly ShipKind[] = ["corvette", "corvette", "corvette"]
const STARTING_BIO_SHIPS: readonly ShipKind[] = ["mauler-1", "mauler-1", "weaver-1"] // events/game_start.txt:1495-1539
const CORDYCEPTIC = "hive-cordyceptic-drones"
const STARGAZERS = "hive-stargazers"
const PROGENITOR = "progenitor-hive"
const REANIMATED_PAIR = 2 // events/game_start.txt:1570-1577
const REANIMATED_TRIO = 3 // events/game_start.txt:1624-1629
const BUILT_COUNTERS: Partial<Record<ShipKind, string>> = {
	corvette: "focus_built_corvettes",
	destroyer: "focus_built_destroyers",
	battleship: "focus_built_battleship",
	titan: "focus_built_titans",
	juggernaut: "focus_built_juggernaut",
}

function affordable({ state, empire, cost }: AffordParams): boolean {
	const stock = state.stockpiles[empire]!.resources
	return Object.entries(cost).every(([resource, amount]) => (stock[resource as keyof typeof stock] ?? 0) >= amount)
}

function specOf({ state, command }: SpecOfParams): ShipSpec {
	const design = SHIPS.currentDesign({ state, empire: command.empire, kind: command.ship })
	return SHIPS.spec({ state, empire: command.empire, kind: command.ship, design })
}

function yardOf({ state, empire }: YardOfParams): number {
	return state.fleets.yards.findIndex((yard) => yard.empire === empire)
}

function queued({ state, empire, kind }: QueuedParams): number {
	let count = 0
	for (const yard of state.fleets.yards) {
		if (yard.empire === empire) count += yard.orders.filter((order) => order.kind === kind).length
	}
	return count
}

function validate({ state, command }: YardParams): YardResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const yard = state.fleets.yards[command.yard]
	if (yard === undefined) return { accepted: false, reason: "unknown-yard" }
	if (yard.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (!SHIPS.buildable({ state, empire: command.empire, kind: command.ship })) return { accepted: false, reason: "not-buildable" }
	const { empire, ship: kind } = command
	if (!CAPITAL_YARDS.allows({ state, empire, kind })) return { accepted: false, reason: "no-capital-yards" } // M32
	if (!HULL_LIMITS.open({ state, empire, kind, queued: queued({ state, empire, kind }) })) return { accepted: false, reason: "hull-limit" }
	if (yard.orders.length >= QUEUE_LIMIT) return { accepted: false, reason: "queue-full" }
	if (!affordable({ state, empire: command.empire, cost: specOf({ state, command }).cost })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function charge({ state, empire, cost }: AffordParams): void {
	const stock = state.stockpiles[empire]!.resources
	for (const [resource, amount] of Object.entries(cost)) stock[resource as keyof typeof stock] -= amount
}

function apply({ state, command }: YardParams): void {
	const spec = specOf({ state, command })
	const yard = state.fleets.yards[command.yard]!
	charge({ state, empire: command.empire, cost: spec.cost })
	yard.alloysSpent += spec.cost.alloys ?? 0
	yard.orders.push({ kind: command.ship, design: spec.design, remaining: spec.buildDays, federation: SHIPS.NO_FEDERATION })
	if (!SHIPS.isCivilian(command.ship)) DESIGNER.issue({ state, empire: command.empire, design: spec.design })
}

function roleOf(kind: ShipKind): FleetRole {
	return SHIPS.isCivilian(kind) ? kind : "military"
}

function launch({ state, yard, order }: LaunchParams): void {
	const ship = SHIPS.create({ state, empire: yard.empire, kind: order.kind, design: order.design })
	ship.federation = order.federation // M51f
	const academy = state.starbases.bases.find((base) => base.system === yard.system && base.empire === yard.empire)?.buildings.reduce((sum, id) => sum + STARBASE_CATALOG.building({ id })!.startingExperience, 0) ?? 0 // M21 fleet academy
	if (academy > 0 && !SHIPS.isCivilian(order.kind)) SHIP_RANKS.award({ ship, xp: academy })
	FLEETS.spawn({ state, empire: yard.empire, system: yard.system, role: roleOf(order.kind), ships: [ship] })
	const counter = BUILT_COUNTERS[order.kind] // M28
	if (counter !== undefined) FLAGS.add({ state, empire: yard.empire, flag: counter, amount: 1 })
	SHIPS.refreshUpkeep({ state, empire: yard.empire })
}

function parallel({ state, yard }: YardRef): number {
	return STARBASE_RECORDS.shipyardSlots({ state, system: yard.system, empire: yard.empire }) ?? 1
}

function day({ state }: StepParams): void {
	for (const yard of state.fleets.yards) {
		const building = yard.orders.slice(0, parallel({ state, yard }))
		for (const order of building) order.remaining -= 1
		for (const order of building) {
			if (order.remaining > 0) continue
			yard.orders.splice(yard.orders.indexOf(order), 1)
			launch({ state, yard, order })
		}
	}
}

function standardShips({ state, empire, kinds }: ShipListParams): Ship[] {
	return kinds
		.filter((kind) => SHIPS.currentDesign({ state, empire, kind }) >= 0)
		.map((kind) => {
			const design = SHIPS.currentDesign({ state, empire, kind })
			DESIGNER.issue({ state, empire, design })
			return SHIPS.create({ state, empire, kind, design })
		})
}

function offspringShip({ state, empire, kind }: KindParams): Ship[] {
	const design = OFFSPRING.design({ state, empire, hull: kind as HullId })
	return design < 0 ? [] : [SHIPS.create({ state, empire, kind, design })]
}

function reanimatedShips({ state, empire, count }: ReanimatedParams): Ship[] {
	return Array.from({ length: count }, () => REANIMATED.ship({ state, empire }))
}

function startingShips({ state, empire }: StartingFleetRef): Ship[] {
	const bio = BIO_SET.uses({ state, empire })
	const civics = state.governments[empire]!.civics
	const progenitor = state.empireTypes[empire]!.origin === PROGENITOR
	const offspringKind: ShipKind = bio ? "weaver-1" : "corvette"
	if (civics.includes(CORDYCEPTIC)) {
		if (civics.includes(STARGAZERS)) return reanimatedShips({ state, empire, count: REANIMATED_TRIO }) // game_start.txt:1610-1636: eager explorers are low-tech starts, so they skip the regular branch
		const third = progenitor ? offspringShip({ state, empire, kind: offspringKind }) : reanimatedShips({ state, empire, count: 1 })
		return [...reanimatedShips({ state, empire, count: REANIMATED_PAIR }), ...third]
	}
	const kinds = bio ? STARTING_BIO_SHIPS : STARTING_SHIPS
	if (!progenitor) return standardShips({ state, empire, kinds })
	return [...standardShips({ state, empire, kinds: kinds.slice(0, -1) }), ...offspringShip({ state, empire, kind: offspringKind })]
}

function startingFleet({ state, empire, system }: StartingFleetParams): void {
	const ships = startingShips({ state, empire })
	if (ships.length > 0) FLEETS.spawn({ state, empire, system, role: "military", ships })
	for (const kind of ["survey", "construction"] as const) {
		const ship = SHIPS.create({ state, empire, kind, design: SHIPS.NO_DESIGN })
		FLEETS.spawn({ state, empire, system, role: kind, ships: [ship] })
	}
	SHIPS.refreshUpkeep({ state, empire })
}

function addYard({ state, empire, system }: StartingFleetParams): void {
	state.fleets.yards.push({ empire, system, orders: [], alloysSpent: 0 })
}

function seed({ state }: StepParams): void {
	state.galaxy.homes.forEach((system, empire) => {
		addYard({ state, empire, system })
		startingFleet({ state, empire, system })
	})
}

function refreshAll({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) SHIPS.refreshUpkeep({ state, empire })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [seed],
}

export const SHIPYARDS = { parallel, refreshAll, addYard, QUEUE_LIMIT, registration, affordable, charge, specOf, yardOf, queued, validate, apply, day, startingShips }
