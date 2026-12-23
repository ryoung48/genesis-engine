import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { darkenVegetationAtElevation } from "@/ui/genesis/shared/color-helpers"
import { OCEAN_LIGHT_BLUE } from "@/ui/genesis/shared/colors/misc"
import { getLakeKindColor } from "@/ui/genesis/shared/region-colors/palette"

const STRIPES = 1
const STRIPES_WITH_BORDER = 3

export function computeLakeSeasonOverlay(
	world: SerializedGenesisWorld,
): Float32Array | null {
	const { topography, rivers } = world
	if (!topography) return null
	const N = topography.length
	const overlay = new Float32Array(N * 4)
	const brackish = darkenVegetationAtElevation(OCEAN_LIGHT_BLUE, 0)
	let hasAny = false
	for (let r = 0; r < N; r++) {
		const season = LAKE_SEASON.of(rivers.lakeSeason[r])
		if (season !== "seasonal" && season !== "drying") continue
		const [cr, cg, cb] =
			getLakeKindColor({ code: topography[r], lakeKind: rivers.lakeKind[r] }) ??
			brackish
		const base = r * 4
		overlay[base] = cr
		overlay[base + 1] = cg
		overlay[base + 2] = cb
		overlay[base + 3] = season === "drying" ? STRIPES_WITH_BORDER : STRIPES
		hasAny = true
	}
	return hasAny ? overlay : null
}
