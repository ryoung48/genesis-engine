import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import {
	HEADCOUNT_MODE_OPTIONS,
	POPULATION_MAP_MODE_OPTIONS,
	type SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
import { getArrivalYears } from "@/ui/genesis/shared/migration-arrival"

export function hasMarketData(world: SerializedGenesisWorld | null): boolean {
	return world?.markets !== undefined
}

export function hasManufacturesData(
	world: SerializedGenesisWorld | null,
): boolean {
	return world?.tradeProfiles !== undefined
}

function hasPopulationModeData(params: {
	world: SerializedGenesisWorld
	mode: SocietyMapMode
}): boolean {
	const { world, mode } = params
	if (mode === "migration") return getArrivalYears(world) !== undefined
	if (mode === "techLevel")
		return (
			world.techLevel !== undefined ||
			(world.population?.techLevel.some(Number.isFinite) ?? false)
		)
	if (mode === "farming" || mode === "wayOfLife") return world.farming !== null
	return true
}

export function getAvailablePopulationModes(
	world: SerializedGenesisWorld | null | undefined,
): ReadonlyArray<SocietyMapMode> {
	return [...HEADCOUNT_MODE_OPTIONS.slice(1), ...POPULATION_MAP_MODE_OPTIONS]
		.map(([mode]) => mode)
		.filter((mode) => !!world && hasPopulationModeData({ world, mode }))
}
