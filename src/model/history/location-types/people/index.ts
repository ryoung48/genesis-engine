import type {
	ProvinceLocationsParams,
	SplitPeopleParams,
} from "@/model/history/location-types/people/types"

function locationsOf({ world, province }: ProvinceLocationsParams): number[] {
	const found: number[] = []
	world.locations.locationProvince.forEach((owner, location) => {
		if (owner === province) found.push(location)
	})
	return found
}

function seatOf({ world, province }: ProvinceLocationsParams): number {
	const region = world.settlementRegions[province] ?? -1
	return region >= 0 ? world.locations.regionLocation[region] : -1
}

// Townspeople live at the seat and country people where the land can feed them.
// Whole people are dealt by largest remainder, so the parts add up to the
// province's rounded total.
function split({
	world,
	ground,
	frame,
	province,
}: SplitPeopleParams): Map<number, number> {
	const locations = locationsOf({ world, province })
	const total = Math.round(
		frame.provincePopulation[province] +
			frame.provincePopulationUrban[province],
	)
	const seat = seatOf({ world, province })
	const town =
		seat >= 0
			? Math.min(total, Math.round(frame.provincePopulationUrban[province]))
			: 0
	const country = total - town
	const parts = locations.map((location) => {
		const share = country * ground.ruralShare[location]
		return { location, whole: Math.floor(share), rest: share % 1 }
	})
	const left = country - parts.reduce((sum, { whole }) => sum + whole, 0)
	parts.sort((a, b) => b.rest - a.rest)
	return new Map(
		parts.map(({ location, whole }, rank) => [
			location,
			whole + (rank < left ? 1 : 0) + (location === seat ? town : 0),
		]),
	)
}

export const LOCATION_PEOPLE = { locationsOf, seatOf, split }
