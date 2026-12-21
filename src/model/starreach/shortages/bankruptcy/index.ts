import { ROSTER } from "@/model/starreach/armies/roster"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { BankruptcyParams } from "@/model/starreach/shortages/bankruptcy/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.shortages().constants[0]
const PREDECESSORS = new Map<string, string>(TABLES.economy().buildings.flatMap((building) => building.upgrades.map((target) => [target, building.id] as const)))

function downgradeBuildings({ state, empire }: BankruptcyParams): void {
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const built of colony.buildings) {
			const lower = PREDECESSORS.get(built.id)
			if (lower !== undefined && BUILDINGS.row(lower) !== undefined) built.id = lower
		}
	}
}

function loseShips({ state, empire }: BankruptcyParams): void {
	const rng = STATE.rng({ state })
	for (const fleet of [...state.fleets.fleets]) {
		if (fleet.empire !== empire) continue
		const kept = fleet.ships.filter((ship) => SHIPS.isCivilian(ship.kind) || rng.random() >= C.defaultedShipLossShare)
		if (kept.length === fleet.ships.length) continue
		fleet.ships = kept
		if (kept.length === 0) FLEETS.remove({ state, fleet })
	}
	SHIPS.refreshUpkeep({ state, empire })
}

function loseArmies({ state, empire }: BankruptcyParams): void {
	ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.empire === empire && army.kind !== "defense") })
}

function apply({ state, empire }: BankruptcyParams): void {
	state.shortages.defaults = state.shortages.defaults.filter((entry) => entry.empire !== empire)
	state.shortages.defaults.push({ empire, until: state.day + C.defaultedYears * PROGRESSION.DAYS_PER_YEAR })
	downgradeBuildings({ state, empire })
	loseShips({ state, empire })
	loseArmies({ state, empire })
}

export const BANKRUPTCY = { apply }
