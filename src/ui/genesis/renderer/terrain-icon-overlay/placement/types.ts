import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

export type TerrainIconView =
	| { kind: "globe"; raised: boolean }
	| { kind: "map"; projectionLatitudeDeg: number }

/** The icons that can show at sizes of `above` and up, nearest first, in the form the shader reads. */
export interface IconTier {
	above: number
	/** World distance between neighbouring mesh regions. */
	regionSpacing: number
	anchor: Float32Array
	tile: Float32Array
	/** Width, largest size at which it is shown, and ink strength. */
	icon: Float32Array
}

export interface TierParams {
	above: number
	fits: Float32Array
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
	/** How far the page reaches up and down from its middle; endless on the globe. */
	pageEdge: number
}

export interface HeadStartParams {
	sites: TerrainIconSites
	i: number
}
