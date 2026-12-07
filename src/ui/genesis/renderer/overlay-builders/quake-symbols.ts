import type { Quake } from "@/model/geography/terrain/earthquakes/types"
import { DOT_SYMBOLS } from "@/ui/genesis/renderer/overlay-builders/dot-symbols"
import type { SiteSymbolSet } from "@/ui/genesis/renderer/types"
import {
	QUAKE_MAGNITUDE_COLORS,
	SEVERITY_RADIUS_SCALES,
} from "@/ui/genesis/shared/region-colors/palette"

const LOWEST_MAGNITUDE = 7
const BINS_PER_UNIT = 2
const COLORS = QUAKE_MAGNITUDE_COLORS.map(DOT_SYMBOLS.rgbHex)

export function quakeBin(magnitude: number): number {
	const bin = Math.floor((magnitude - LOWEST_MAGNITUDE) * BINS_PER_UNIT)
	return Math.max(0, Math.min(COLORS.length - 1, bin))
}

export function buildQuakeSymbolData({
	quakes,
	r_xyz,
}: {
	quakes: Quake[]
	r_xyz: Float32Array
}): SiteSymbolSet | null {
	if (quakes.length === 0) return null
	const xyz = new Float32Array(3 * quakes.length)
	quakes.forEach(({ region }, i) => {
		xyz.set(r_xyz.subarray(3 * region, 3 * region + 3), 3 * i)
	})
	return {
		data: {
			r_xyz: xyz,
			key: Uint8Array.from(quakes, (quake) => quakeBin(quake.magnitude)),
			side: new Int8Array(quakes.length),
		},
		colors: COLORS,
		radiusScales: SEVERITY_RADIUS_SCALES,
	}
}
