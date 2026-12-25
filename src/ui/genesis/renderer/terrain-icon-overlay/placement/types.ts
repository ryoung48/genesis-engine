import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

export type TerrainIconView =
	| { kind: "globe"; raised: boolean }
	| { kind: "map"; projectionLatitudeDeg: number }

/** Drawing data per icon, nearest first, in the form the shader reads. */
export interface DrawnIcons {
	anchor: Float32Array
	tile: Float32Array
	/** Width, largest size at which it is shown, and ink strength. */
	icon: Float32Array
}

export interface IconPlacement {
	/** World distance between neighbouring mesh regions. */
	regionSpacing: number
	/** From few icons to all; each holds every icon shown at sizes of `above` and up. */
	tiers: (DrawnIcons & { above: number })[]
}

export interface TierParams {
	above: number
	drawn: DrawnIcons
}

export interface PlaceIconsParams {
	sites: TerrainIconSites
	view: TerrainIconView
}

export interface ArrangeParams {
	sites: TerrainIconSites
	positions: Float32Array
	/** Component of each position that points up the page. */
	upAxis: 1 | 2
	/** World distance between neighbouring mesh regions. */
	regionSpacing: number
}

export interface HeadStartParams {
	sites: TerrainIconSites
	i: number
}
