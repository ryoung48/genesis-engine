import type { GenesisVolcanism } from "@/model/geography/terrain/volcano-edifices/types"
import { DOT_SYMBOLS } from "@/ui/genesis/renderer/overlay-builders/dot-symbols"
import type { SiteSymbolSet } from "@/ui/genesis/renderer/types"
import {
	SUPERVOLCANO_DOT_COLOR,
	VOLCANO_PAST_VEI_COLORS,
} from "@/ui/genesis/shared/region-colors/palette"

const LOWEST_VEI = 4
const SUPERVOLCANO_KEY = VOLCANO_PAST_VEI_COLORS.length
const COLORS = [...VOLCANO_PAST_VEI_COLORS, SUPERVOLCANO_DOT_COLOR].map(
	DOT_SYMBOLS.rgbHex,
)
const SCALES = DOT_SYMBOLS.unitScales(COLORS)

function pastKey(largestPastVei: number | null): number {
	return largestPastVei === null ? 0 : largestPastVei - LOWEST_VEI + 1
}

export function buildVolcanoSymbolData({
	volcanoes,
	r_xyz,
}: {
	volcanoes: GenesisVolcanism["volcanoes"]
	r_xyz: Float32Array
}): SiteSymbolSet | null {
	if (volcanoes.length === 0) return null
	const dots = volcanoes.flatMap((volcano) => {
		const first = {
			region: volcano.region,
			key: pastKey(volcano.largestPastVei),
			side: 0,
		}
		return volcano.supervolcano
			? [first, { region: volcano.region, key: SUPERVOLCANO_KEY, side: 1 }]
			: [first]
	})
	const xyz = new Float32Array(3 * dots.length)
	dots.forEach(({ region }, i) => {
		xyz.set(r_xyz.subarray(3 * region, 3 * region + 3), 3 * i)
	})
	return {
		data: {
			r_xyz: xyz,
			key: Uint8Array.from(dots, (dot) => dot.key),
			side: Int8Array.from(dots, (dot) => dot.side),
		},
		colors: COLORS,
		radiusScales: SCALES,
	}
}
