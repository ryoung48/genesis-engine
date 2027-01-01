import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import type {
	Placer,
	PlacerParams,
} from "@/ui/genesis/renderer/settlement-sprawl/place/types"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"

function of({ view }: PlacerParams): Placer {
	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	return {
		projection,
		place: ({ at, elevation }) => {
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
		},
	}
}

export const SPRAWL_PLACE = { of }
