import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import {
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
	if (mode === "development") return world.development !== undefined
	if (mode === "knowledge") return world.knowledge !== undefined
	if (mode === "techLevel")
		return world.population?.techLevel.some(Number.isFinite) ?? false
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
	return POPULATION_MAP_MODE_OPTIONS.map(([mode]) => mode).filter(
		(mode) => !!world && hasPopulationModeData({ world, frame, mode }),
	)
}
