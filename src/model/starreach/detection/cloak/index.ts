import type { FleetCloakParams, ShipCloakParams, StrengthParams } from "@/model/starreach/detection/cloak/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { CloakLevelRow } from "@/model/starreach/tables/types"

const LEVELS: readonly CloakLevelRow[] = [...TABLES.starbases().cloakLevels].sort((a, b) => a.strength - b.strength)
const NO_CLOAK: CloakLevelRow = LEVELS[0]!
const TOP_LEVEL = LEVELS[LEVELS.length - 1]!

function level({ strength }: StrengthParams): CloakLevelRow {
	const whole = Math.min(TOP_LEVEL.strength, Math.max(0, Math.floor(strength)))
	return LEVELS.find((row) => row.strength === whole) ?? NO_CLOAK
}

function speedMult({ strength }: StrengthParams): number {
	return level({ strength }).speedMult
}

function shipStrength({ state, empire, ship }: ShipCloakParams): number {
	if (ship.design < 0) return 0
	const base = state.designs[empire]!.designs[ship.design]!.stats.cloak
	if (base <= 0) return 0
	return base + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["cloaking-strength"] ?? 0)
}

function fleetStrength({ state, fleet }: FleetCloakParams): number {
	if (fleet.ships.length === 0) return 0
	let weakest = Infinity
	for (const ship of fleet.ships) weakest = Math.min(weakest, shipStrength({ state, empire: fleet.empire, ship }))
	return weakest
}

export const CLOAK = { level, speedMult, shipStrength, fleetStrength }
