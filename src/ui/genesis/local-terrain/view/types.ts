import type { RefObject } from "react"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { LocalScene } from "@/ui/genesis/local-terrain/scene/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export interface TerrainPlace {
	name: string
	center: Vec3
}

export interface LocalTerrainViewProps {
	world: SerializedGenesisWorld
	place: TerrainPlace
	unitSystem: UnitSystem
	onClose: () => void
}

export interface UseLocalTerrainParams {
	world: SerializedGenesisWorld
	center: Vec3
	canvasRef: RefObject<HTMLCanvasElement | null>
}

export interface LocalTerrain extends LocalTerrainStatus {
	look: LocalScene["look"]
	hold: LocalScene["hold"]
}

export interface WalkPadProps {
	hold: LocalScene["hold"]
}

export interface LocalTerrainStatus {
	// Share of the ground that is ready, from 0 to 1; null while nothing is being made
	progress: number | null
	error: string | null
	// Km across the area on show, or null before the first
	acrossKm: number | null
}
