import { LOCATION_TYPES } from "@/model/history/location-types"
import { LOCATION_PEOPLE } from "@/model/history/location-types/people"
import type { LocationType } from "@/model/history/location-types/types"
import { GOODS } from "@/model/society/economy/goods"
import { getProvinceAreaKm2 } from "@/ui/genesis/shared/population-density"
import { LAND_STATS } from "@/ui/genesis/wiki-bridge/land"
import type {
	DescribeLocationParams,
	FollowersParams,
	LocationNameParams,
	ProvincePlacesParams,
} from "@/ui/genesis/wiki-bridge/location/types"
import { LOCATION_WHY } from "@/ui/genesis/wiki-bridge/location/why"
import type {
	LocationFollowers,
	LocationWikiData,
} from "@/ui/wiki/location/types"
import type { ProvinceWikiLink } from "@/ui/wiki/province/types"

const KEEPERS: Partial<Record<LocationType, string>> = {
	castle: "Only its garrison",
	tribal: "Only its warriors",
	temple: "Only its clergy",
}

function name({
	display: { world },
	location,
	getProvinceName,
	getLocationName,
}: LocationNameParams): string {
	const province = world.locations.locationProvince[location]
	return LOCATION_PEOPLE.seatOf({ world, province }) === location
		? getProvinceName(province)
		: getLocationName({ location, province })
}

function places({
	display,
	province,
	onSelectLocation,
	...naming
}: ProvincePlacesParams): ProvinceWikiLink[] {
	if (!display || province === null) return []
	const { world, types } = display
	const seat = LOCATION_PEOPLE.seatOf({ world, province })
	return LOCATION_PEOPLE.locationsOf({ world, province })
		.sort((a, b) => Number(b === seat) - Number(a === seat))
		.map((location): ProvinceWikiLink => {
			const title = name({ display, location, ...naming })
			return {
				label: LOCATION_TYPES.entryOf({ types, location }).label,
				name: title,
				color: null,
				title,
				onClick: () => onSelectLocation(location),
			}
		})
}

// Provinces hold a single culture and a single religion, so one row speaks for
// everybody.
function followers({
	rows,
	id,
	onSelect,
}: FollowersParams): LocationFollowers[] {
	const row = rows.find((entry) => entry.id === id)
	return row
		? [
				{
					name: row.name,
					color: `rgb(${row.color.join(",")})`,
					onClick: () => onSelect(id),
				},
			]
		: []
}

function describe({
	display,
	world,
	location,
	backLabel,
	unitSystem,
	getRiverName,
	onBack,
	onFocus,
	onSelectProvince,
	onSelectNation,
	onSelectCulture,
	onSelectReligion,
	...naming
}: DescribeLocationParams): LocationWikiData | null {
	if (!display || !world || location === null) return null
	const { types, frame, ground } = display
	const { locations, provinces } = display.world
	const province = locations.locationProvince[location]
	const region = types.site[location]
	const { form, type, label } = LOCATION_TYPES.entryOf({ types, location })
	const reason = LOCATION_TYPES.reasonOf({ types, location })
	const nation = frame.nations.get(frame.provinceNation[province])
	const culture = frame.provinceCulture[province]
	const good = GOODS.all[world.locationGoods?.[location] ?? -1]
	const population =
		LOCATION_PEOPLE.split({
			world: display.world,
			ground,
			frame,
			province,
		}).get(location) ?? 0
	const inhabited = population > 0
	return {
		title: name({ display, location, ...naming }),
		type: label,
		back: { label: backLabel, onClick: onBack },
		province: {
			name: naming.getProvinceName(province),
			onClick: () => onSelectProvince(province),
		},
		owner: nation
			? {
					id: nation.id,
					name: nation.name,
					color: `rgb(${nation.color.join(",")})`,
				}
			: null,
		onSelectNation,
		onFocus: () => onFocus({ province, region }),
		why: LOCATION_WHY.describe({
			reason,
			subject: types.subject[location],
			nation: nation?.id ?? -1,
			culture,
			good: good && good.inputs.length === 0 ? good.name.toLowerCase() : "",
			smallTown: form === "small_town",
			sacredTo:
				reason === "holy_site" || reason === "holy_seat"
					? -1
					: types.sacredTo[location],
			names: {
				nation: (id) => frame.nations.get(id)?.name ?? "its nation",
				religion: (id) =>
					frame.religions.find((row) => row.id === id)?.name ?? "local",
				culture: (id) =>
					frame.cultures.find((row) => row.id === id)?.name ?? "local people",
				river: getRiverName,
			},
		}),
		population,
		keepers: KEEPERS[type] ?? "Nobody lives here",
		religions: inhabited
			? followers({
					rows: frame.religions,
					id: frame.provinceReligion[province],
					onSelect: onSelectReligion,
				})
			: [],
		cultures: inhabited
			? followers({
					rows: frame.cultures,
					id: culture,
					onSelect: onSelectCulture,
				})
			: [],
		land: LAND_STATS.describe({
			world,
			region,
			areaKm2:
				(getProvinceAreaKm2(world, province) * locations.size[location]) /
				Math.max(1, provinces.size[province]),
			unitSystem,
		}),
	}
}

export const LOCATION_WIKI = { describe, places }
