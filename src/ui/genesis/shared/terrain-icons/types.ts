import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { uiTerrainIcons } from "@/ui/components/tokens"

type TreeIconKind =
	| "rainforest"
	| "palm"
	| "acacia"
	| "baobab"
	| "laurel"
	| "oak"
	| "redwood"
	| "spruce"
	| "larch"
	| "cypress"
	| "snag"

type GroundIconKind = "grass" | "tundra" | "scrub" | "cactus" | "stones"

type ReliefIconKind = "mountain" | "snowPeak" | "hill" | "dune"

export type TerrainIconKind = TreeIconKind | GroundIconKind | ReliefIconKind

export type IconCover = keyof typeof uiTerrainIcons.spacingPx

export interface ClimatePlants {
	main: TreeIconKind | GroundIconKind
	mixedIn: TreeIconKind | GroundIconKind
	cover: IconCover
}

export interface SiteIcon {
	kind: TerrainIconKind
	cover: IconCover
}

export interface TerrainIconSites {
	region: Int32Array
	kind: Uint8Array
	spacingPx: Float32Array
	r_xyz: Float32Array
	elevation: Float32Array
	numRegions: number
}

export interface BuildTerrainIconSitesParams {
	world: SerializedGenesisWorld
	observed: boolean
}

export interface IconAtParams {
	world: SerializedGenesisWorld
	pasta: Uint8Array
	region: number
}
