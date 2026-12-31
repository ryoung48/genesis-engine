import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { VEC3 } from "@/model/shared/math/vec3"
import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import { getColor } from "@/ui/genesis/shared/colors"
import { climateZoneColor } from "@/ui/genesis/shared/colors/misc"
import { vegetationColor } from "@/ui/genesis/shared/colors/vegetation"
import { getProvinceAreaKm2 } from "@/ui/genesis/shared/population-density"
import { getTopographyColor } from "@/ui/genesis/shared/region-colors/palette"
import {
	formatArea,
	formatElevation,
	formatLatLon,
	rgbToCss,
} from "@/ui/genesis/shared/ui-format"
import { PROVINCE_ECONOMY } from "@/ui/genesis/wiki-bridge/province/economy"
import type {
	DescribeProvinceParams,
	ProvinceDescription,
	ProvinceFrameIndexParams,
} from "@/ui/genesis/wiki-bridge/province/types"
import type { ProvinceWikiLink } from "@/ui/wiki/province/types"

function frameIndex({
	world,
	history,
	province,
}: ProvinceFrameIndexParams): number | null {
	if (!history.state) return null
	const raw = world.provinces?.realIds?.[province] ?? province
	return history.state.provinceMap.realIdToCompact.get(String(raw)) ?? null
}

function worldIndex({
	world,
	history,
	province,
}: ProvinceFrameIndexParams): number | null {
	const raw = history.state?.provinceMap.compactToRealId[province]
	if (raw === undefined) return null
	if (world.provinces?.realIds) {
		const index = world.provinces.realIds.indexOf(raw)
		return index >= 0 ? index : null
	}
	return province >= 0 && province < (world.provinces?.count ?? 0)
		? province
		: null
}

function describe(input: DescribeProvinceParams): ProvinceDescription {
	const { world, history, province, unitSystem } = input
	if (
		!world?.provinces ||
		province === null ||
		province < 0 ||
		province >= world.provinces.count
	)
		return null
	const region = world.provinces.seeds[province]
	const index = frameIndex({ world, history, province })
	const frame = history.query?.frame
	const nation = (id: number) => {
		if (id < 0 || !frame) return null
		const entry = frame.nations.get(id)
		return entry
			? { id, name: entry.name, color: `rgb(${entry.color.join(",")})` }
			: null
	}
	const xyz = world.mesh.r_xyz
	const latitude =
		(Math.asin(Math.max(-1, Math.min(1, xyz[3 * region + 2]))) * 180) / Math.PI
	const longitude =
		(Math.atan2(xyz[3 * region + 1], xyz[3 * region]) * 180) / Math.PI
	const stats: StatEntry[] = [
		{
			label: "Area",
			value: formatArea(getProvinceAreaKm2(world, province), unitSystem),
		},
		{
			label: "Location",
			value: Number.isFinite(latitude + longitude)
				? formatLatLon({ latitude, longitude })
				: "Unavailable",
		},
		{
			label: "Elevation",
			value: Number.isFinite(world.elevation_km[region])
				? formatElevation(world.elevation_km[region], unitSystem)
				: "Unavailable",
			swatchColor: Number.isFinite(world.elevation_km[region])
				? rgbToCss(getColor(world.elevation_km[region], "terrain"))
				: null,
		},
		{
			label: "Terrain",
			value:
				CLASSIFICATION.genesisTopographyLabels[
					world.topography?.[region] ?? -1
				] ?? "Unavailable",
			swatchColor:
				world.topography?.[region] === undefined
					? null
					: (() => {
							const color = getTopographyColor(world.topography[region])
							return color ? rgbToCss(color) : null
						})(),
		},
		{
			label: "Vegetation",
			value: VEGETATION.biomeLabels[world.vegetation[region]] ?? "Unavailable",
			swatchColor: world.isLand[region]
				? rgbToCss(vegetationColor(world.vegetation[region]))
				: null,
		},
	]
	stats.push({
		label: "Climate",
		value:
			VEGETATION.climateLabels[world.climateZones[region]] ?? "Unavailable",
		swatchColor: rgbToCss(climateZoneColor(world.climateZones[region])),
	})
	const societyStats: StatEntry[] = []
	const societyLinks: ProvinceWikiLink[] = []
	const hasReligionWiki = !!(
		world.religionTypes &&
		world.religionFamilies &&
		world.holySites
	)
	if (frame && index !== null) {
		const culture = frame.cultures.find(
			(entry) => entry.id === frame.provinceCulture[index],
		)
		const religion = frame.religions.find(
			(entry) => entry.id === frame.provinceReligion[index],
		)
		societyStats.push(
			{
				label: "Population",
				value: Math.round(
					frame.provincePopulation[index] ?? 0,
				).toLocaleString(),
			},
			{
				label: "Urban population",
				value: Math.round(
					frame.provincePopulationUrban[index] ?? 0,
				).toLocaleString(),
			},
		)
		for (const { label, entry, onSelect } of [
			{ label: "Culture", entry: culture, onSelect: input.onSelectCulture },
			{
				label: "Religion",
				entry: religion,
				onSelect: hasReligionWiki ? input.onSelectReligion : null,
			},
		]) {
			const color = entry ? `rgb(${entry.color.join(", ")})` : null
			if (entry && color && onSelect)
				societyLinks.push({
					label,
					name: entry.name,
					color,
					title: entry.name,
					onClick: () => onSelect(entry.id),
				})
			else
				societyStats.push({
					label,
					value: entry?.name ?? "Unavailable",
					swatchColor: color,
				})
		}
	}
	const title =
		world.provinces.names?.[province] ??
		(index === null ? null : history.state?.provinceMeta[index]?.name) ??
		input.getProvinceName(province)
	return {
		province,
		title,
		planetTitle: input.planetName,
		sourceId: world.provinces.realIds?.[province] ?? null,
		stats,
		societyStats,
		societyLinks,
		owner: frame && index !== null ? nation(frame.provinceNation[index]) : null,
		controller:
			frame && index !== null ? nation(frame.provinceController[index]) : null,
		societyAvailable: !!frame && index !== null,
		onBack: input.onBack,
		onFocus: input.onFocus,
		onOpenTerrain: world.isEarthImport
			? null
			: () =>
					input.onOpenTerrain({
						name: title,
						center: VEC3.unit(VEC3.at({ xyz, cell: region })),
					}),
		onSelectNation: input.onSelectNation,
		economy: PROVINCE_ECONOMY.describe({
			world,
			province,
			getProvinceName: input.getProvinceName,
			onSelectProvince: input.onSelectProvince,
		}),
	}
}

export const PROVINCE_WIKI = { describe, frameIndex, worldIndex }
