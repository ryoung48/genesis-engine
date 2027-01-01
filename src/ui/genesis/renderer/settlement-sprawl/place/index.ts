import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import type { Spot } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { PlaceViewParams } from "@/ui/genesis/renderer/settlement-sprawl/place/types"
import type { Place } from "@/ui/genesis/renderer/settlement-sprawl/types"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"

/** Puts spots of ground where a view draws them. */
function of({ view, projection }: PlaceViewParams): (spot: Spot) => Place {
	return ({ at, elevation }) => {
		if (projection) {
			const { lon, lat } = projection.projectCartesian(...at)
			return projection.projectRadians(lon, lat, uiParchment.sprawl.mapDepth)
		}
		const relief =
			view.kind === "globe" && view.raised
				? Math.max(0, elevation) * TERRAIN_ELEVATION_SCALE
				: 0
		const radius = 1 + relief + uiTerrainIcons.globeLift
		return [at[0] * radius, at[1] * radius, at[2] * radius] as const
	}
}

export const SPRAWL_PLACE = { of }
