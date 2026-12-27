import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import { getProvinceAreaKm2 } from "@/ui/genesis/shared/population-density"
import { LAND_STATS } from "@/ui/genesis/wiki-bridge/land"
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
	const stats = LAND_STATS.describe({
		world,
		region,
		areaKm2: getProvinceAreaKm2(world, province),
		unitSystem,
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
					frame.provincePopulation[index] +
						frame.provincePopulationUrban[index],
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
	return {
		province,
		title:
			world.provinces.names?.[province] ??
			(index === null ? null : history.state?.provinceMeta[index]?.name) ??
			input.getProvinceName(province),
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
		onSelectNation: input.onSelectNation,
		places: input.places,
		economy: PROVINCE_ECONOMY.describe({
			world,
			province,
			getProvinceName: input.getProvinceName,
			onSelectProvince: input.onSelectProvince,
		}),
	}
}

export const PROVINCE_WIKI = { describe, frameIndex, worldIndex }
