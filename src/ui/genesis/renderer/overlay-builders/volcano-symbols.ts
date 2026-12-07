import type { Eruption } from "@/model/geography/terrain/eruptions/types"
import { DOT_SYMBOLS } from "@/ui/genesis/renderer/overlay-builders/dot-symbols"
import type { SiteSymbolSet } from "@/ui/genesis/renderer/types"
import {
	SEVERITY_RADIUS_SCALES,
	VOLCANO_VEI_COLORS,
} from "@/ui/genesis/shared/region-colors/palette"

const LOWEST_VEI = 4
const COLORS = VOLCANO_VEI_COLORS.map(DOT_SYMBOLS.rgbHex)

export function veiBin(vei: number): number {
	return Math.max(0, Math.min(COLORS.length - 1, vei - LOWEST_VEI))
}

export function buildVolcanoSymbolData({
	eruptions,
	r_xyz,
}: {
	eruptions: Eruption[]
	r_xyz: Float32Array
}): SiteSymbolSet | null {
	if (eruptions.length === 0) return null
	const xyz = new Float32Array(3 * eruptions.length)
	eruptions.forEach(({ region }, i) => {
		xyz.set(r_xyz.subarray(3 * region, 3 * region + 3), 3 * i)
	})
	return {
		data: {
			r_xyz: xyz,
			key: Uint8Array.from(eruptions, (eruption) => veiBin(eruption.vei)),
			side: new Int8Array(eruptions.length),
		},
		colors: COLORS,
		radiusScales: SEVERITY_RADIUS_SCALES,
	}
}
