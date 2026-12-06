import { CAVES } from "@/model/geography/terrain/caves"
import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import { DOT_SYMBOLS } from "@/ui/genesis/renderer/overlay-builders/dot-symbols"
import type { SiteSymbolSet } from "@/ui/genesis/renderer/types"
import { CAVE_DOT_COLORS } from "@/ui/genesis/shared/region-colors/palette"

const COLORS = CAVES.types.map((type) =>
	DOT_SYMBOLS.rgbHex(CAVE_DOT_COLORS[type]),
)
const SCALES = DOT_SYMBOLS.unitScales(COLORS)

export function buildCaveSymbolData(sites: GenesisCaveSites): SiteSymbolSet {
	return {
		data: {
			r_xyz: sites.xyz,
			key: sites.type,
			side: new Int8Array(sites.type.length),
		},
		colors: COLORS,
		radiusScales: SCALES,
	}
}
