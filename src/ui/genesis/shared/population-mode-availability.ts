import type { WorldFrame } from "@/model/history/world-frame/types"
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

function hasPopulationModeData(params: {
	world: SerializedGenesisWorld
	frame: WorldFrame | null
	mode: SocietyMapMode
}): boolean {
	const { world, frame, mode } = params
	if (mode === "disease") return frame !== null && frame.diseases.length > 0
	if (mode === "migration") return getArrivalYears(world) !== undefined
	if (mode === "techLevel")
		return (
			world.techLevel !== undefined ||
			(world.population?.techLevel.some(Number.isFinite) ?? false)
		)
	if (mode === "farming" || mode === "wayOfLife") return world.farming !== null
	return true
}

export function getAvailablePopulationModes({
	world,
	frame,
}: {
	world: SerializedGenesisWorld | null | undefined
	frame: WorldFrame | null
}): ReadonlyArray<SocietyMapMode> {
	return [...HEADCOUNT_MODE_OPTIONS.slice(1), ...POPULATION_MAP_MODE_OPTIONS]
		.map(([mode]) => mode)
		.filter((mode) => !!world && hasPopulationModeData({ world, frame, mode }))
}
