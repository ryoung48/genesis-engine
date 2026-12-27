import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import { getColor } from "@/ui/genesis/shared/colors"
import { climateZoneColor } from "@/ui/genesis/shared/colors/misc"
import { vegetationColor } from "@/ui/genesis/shared/colors/vegetation"
import { getTopographyColor } from "@/ui/genesis/shared/region-colors/palette"
import {
	formatArea,
	formatElevation,
	formatLatLon,
	rgbToCss,
} from "@/ui/genesis/shared/ui-format"
import type { LandStatsParams } from "@/ui/genesis/wiki-bridge/land/types"

const UNAVAILABLE = "Unavailable"

function describe({
	world,
	region,
	areaKm2,
	unitSystem,
}: LandStatsParams): StatEntry[] {
	const xyz = world.mesh.r_xyz
	const latitude =
		(Math.asin(Math.max(-1, Math.min(1, xyz[3 * region + 2]))) * 180) / Math.PI
	const longitude =
		(Math.atan2(xyz[3 * region + 1], xyz[3 * region]) * 180) / Math.PI
	const elevation = world.elevation_km[region]
	const topography = world.topography?.[region]
	const topographyColor =
		topography === undefined ? null : getTopographyColor(topography)
	return [
		{ label: "Area", value: formatArea(areaKm2, unitSystem) },
		{
			label: "Location",
			value: Number.isFinite(latitude + longitude)
				? formatLatLon({ latitude, longitude })
				: UNAVAILABLE,
		},
		{
			label: "Elevation",
			value: Number.isFinite(elevation)
				? formatElevation(elevation, unitSystem)
				: UNAVAILABLE,
			swatchColor: Number.isFinite(elevation)
				? rgbToCss(getColor(elevation, "terrain"))
				: null,
		},
		{
			label: "Terrain",
			value:
				CLASSIFICATION.genesisTopographyLabels[topography ?? -1] ?? UNAVAILABLE,
			swatchColor: topographyColor ? rgbToCss(topographyColor) : null,
		},
		{
			label: "Vegetation",
			value: VEGETATION.biomeLabels[world.vegetation[region]] ?? UNAVAILABLE,
			swatchColor: world.isLand[region]
				? rgbToCss(vegetationColor(world.vegetation[region]))
				: null,
		},
		{
			label: "Climate",
			value:
				VEGETATION.climateLabels[world.climateZones[region]] ?? UNAVAILABLE,
			swatchColor: rgbToCss(climateZoneColor(world.climateZones[region])),
		},
	]
}

export const LAND_STATS = { describe }
