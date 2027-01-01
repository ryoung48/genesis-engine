import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

export interface CoverSizesParams {
	sites: TerrainIconSites & {
		/** Largest size, in world units, at which a mountain is drawn swollen. */
		regionReach: number
	}
	positions: Float32Array
	upAxis: number
	/** Largest size each icon shows at, and the smallest size of the tier. */
	fits: Float32Array
	above: number
	widthOf: (i: number) => number
}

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
	/** Swell up close, 1 for a drawing that needs the rivers shown, and how far into the swelling it lasts. */
	trait: Float32Array
	/** Per icon, the sizes between which a swollen mountain hides it. */
	cover: Float32Array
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
}

export interface HeadStartParams {
	sites: TerrainIconSites
	i: number
}
