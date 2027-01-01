import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

export type Probe = (point: TownPoint) => number | null

export interface SiteParams {
	dry: boolean
	probe: Probe
	/** Radius of the town before water reshapes it, in house widths. */
	radius: number
}

export interface LookParams extends SiteParams {
	centre: TownPoint
}

export interface Site {
	dry: boolean
	probe: Probe
	/** Middle of the built ground. */
	centre: TownPoint
	/** Distance from the centre to the first water along each of `SITE.rays` even rays, or the farthest looked at. */
	shore: number[]
}

export interface ShoreParams {
	probe: Probe
	from: TownPoint
	heading: TownPoint
	farthest: number
	pace: number
}
