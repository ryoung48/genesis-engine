import type { ChanceParams, HavenParams, HealthSnapshot, PickParams, Retreat, SnapshotParams, WithdrawParams } from "@/model/starreach/combat/disengage/types"
import { FLEETS } from "@/model/starreach/fleets"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import { TABLES } from "@/model/starreach/tables"
import type { HullId } from "@/model/starreach/tables/types"

const SHIPS_TABLE = TABLES.ships()
const C = SHIPS_TABLE.constants[0]
const HULL_DISENGAGE = new Map<string, number>(SHIPS_TABLE.hulls.map((row) => [row.id as HullId, row.disengage]))
const STAR_REDUCTION = new Map<string, number>(
	TABLES.starClasses()
		.classes.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)["ship-disengage"] ?? 0] as const)
		.filter(([, reduction]) => reduction !== 0),
)

function healthOf(ship: Ship): number {
	return ship.layers.armor + ship.layers.hull
}

function maxHealthOf(ship: Ship): number {
	return ship.max.armor + ship.max.hull
}

function snapshot({ hits }: SnapshotParams): HealthSnapshot {
	const before: HealthSnapshot = new Map()
	for (const hit of hits) {
		if (hit.target.kind === "ship" && !before.has(hit.target.ship)) before.set(hit.target.ship, { fleet: hit.target.fleet, health: healthOf(hit.target.ship) })
	}
	return before
}

function chance({ ship, before, hull, mods, starReduction, friendly }: ChanceParams): number {
	const max = maxHealthOf(ship)
	if (max <= 0 || before >= max * C.disengageHealthThreshold) return 0
	const lost = Math.max(0, before - healthOf(ship)) / max
	const scaled = Math.min(C.disengageMaxChance, (C.disengageBaseChance * lost) / C.disengageHealthThreshold)
	const mult = Math.max(0, hull * (1 + (mods["ship-disengage-chance"] ?? 0)) + (mods["ship-disengage"] ?? 0) + starReduction)
	const single = Math.min(1, scaled * mult * (friendly ? C.disengageFriendlyMult : 1))
	const rolls = 1 + Math.max(0, mods["ship-disengage-opportunities"] ?? 0)
	return 1 - (1 - single) ** rolls
}

function pick({ state, before, modsOf, rng }: PickParams): Retreat[] {
	const retreats: Retreat[] = []
	for (const [ship, { fleet, health }] of before) {
		if (fleet.role !== "military" || ship.layers.hull <= 0 || health >= maxHealthOf(ship) * C.disengageHealthThreshold) continue
		const hull = HULL_DISENGAGE.get(ship.kind)
		if (hull === undefined || hull <= 0) continue
		const probability = chance({
			ship,
			before: health,
			hull,
			mods: modsOf(fleet),
			starReduction: STAR_REDUCTION.get(state.worlds.systems.starClass[fleet.system]!) ?? 0,
			friendly: state.galaxy.systemOwner[fleet.system] === fleet.empire,
		})
		if (probability <= 0 || rng.uniform() >= probability) continue
		const found = retreats.find((entry) => entry.fleet === fleet)
		if (found === undefined) retreats.push({ fleet, ships: [ship] })
		else found.ships.push(ship)
	}
	return retreats
}

function haven({ state, fleet }: HavenParams): number {
	const { positions, systemOwner } = state.galaxy
	const here = fleet.system
	const owned: { system: number; distance: number }[] = []
	for (let system = 0; system < systemOwner.length; system++) {
		if (systemOwner[system] !== fleet.empire || system === here) continue
		owned.push({ system, distance: Math.hypot(positions[system * 2]! - positions[here * 2]!, positions[system * 2 + 1]! - positions[here * 2 + 1]!) })
	}
	owned.sort((a, b) => a.distance - b.distance || a.system - b.system)
	for (const { system } of owned) if (FLEETS.plan({ state, fleet, stops: [system] }) !== null) return system
	return -1
}

function withdraw({ state, retreats }: WithdrawParams): void {
	for (const { fleet, ships } of retreats) {
		const leaving = ships.filter((ship) => fleet.ships.includes(ship))
		if (leaving.length === 0) continue
		const destination = haven({ state, fleet })
		if (destination < 0) continue
		const group = leaving.length === fleet.ships.length ? fleet : FLEETS.spawn({ state, empire: fleet.empire, system: fleet.system, role: fleet.role, ships: leaving })
		if (group !== fleet) {
			fleet.ships = fleet.ships.filter((ship) => !leaving.includes(ship))
			group.at = { ...fleet.at }
		}
		FLEETS.order({ state, fleet: group, stops: [destination] })
	}
}

export const DISENGAGE = { snapshot, chance, pick, withdraw }
