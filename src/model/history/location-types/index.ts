import { LOCATION_FORMS } from "@/model/history/location-types/forms"
import { LOCATION_GROUND } from "@/model/history/location-types/ground"
import { LOCATION_SANCTUARIES } from "@/model/history/location-types/sanctuaries"
import { LOCATION_STRONGHOLDS } from "@/model/history/location-types/strongholds"
import type {
	AssignLocationTypesParams,
	IsTownParams,
	LocationTypes,
	LocationTypesContext,
	ProvinceSeatsParams,
} from "@/model/history/location-types/types"
import { RECORD_ROUTES } from "@/model/history/record/routes"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"

const METROPOLIS_TIER = 3
// Flat temperate woodland scores 1.25; desert, high mountain and tundra edge
// away from water fall below this.
const POOR_LAND = 0.15
// Below the smallest town, which starts at 1,000 townspeople.
const HAMLET_PEOPLE = 1000

// Provinces with a town, a road's end or a market center.
function provinceSeats({
	frame,
	settlementRegions,
	leaderLevel,
}: ProvinceSeatsParams): Uint8Array {
	const { townMin } = SETTLEMENT_TUNING.at({ leaderLevel })
	const endpoints = RECORD_ROUTES.endpoints(frame.routes)
	return Uint8Array.from(settlementRegions, (region, province) =>
		region >= 0 &&
		(frame.provincePopulationUrban[province] >= townMin ||
			endpoints.has(province) ||
			frame.markets?.[province] === province)
			? 1
			: 0,
	)
}

// No neighbouring town of the same nation is larger.
function largestAround({
	frame,
	provinces,
	seats,
	province,
}: IsTownParams): boolean {
	const urban = frame.provincePopulationUrban
	for (
		let i = provinces.adjOffset[province];
		i < provinces.adjOffset[province + 1];
		i++
	) {
		const other = provinces.adjList[i]
		if (
			seats[other] &&
			frame.provinceNation[other] === frame.provinceNation[province] &&
			(urban[other] > urban[province] ||
				(urban[other] === urban[province] && other < province))
		)
			return false
	}
	return true
}

function placeTowns(context: LocationTypesContext): void {
	const { frame, world, seats, seatLocation, capitals, towns, types } = context
	for (let province = 0; province < seats.length; province++) {
		if (!seats[province]) continue
		const tier = SETTLEMENT_TIER.index(frame.provincePopulationUrban[province])
		const nation = capitals.get(province)
		const reason =
			nation !== undefined
				? "capital"
				: tier >= METROPOLIS_TIER
					? "metropolis"
					: frame.markets?.[province] === province
						? "market"
						: largestAround({
									frame,
									provinces: world.provinces,
									seats,
									province,
								})
							? "largest_town"
							: null
		if (!reason) continue
		towns[province] = 1
		LOCATION_FORMS.place({
			types,
			location: seatLocation[province],
			form:
				tier >= METROPOLIS_TIER ? "metropolis" : tier === 2 ? "city" : "town",
			reason,
			subject: nation ?? province,
			site: world.settlementRegions[province],
		})
	}
}

function placeCountryside(context: LocationTypesContext): void {
	const { world, frame, ground, types, settled, seats, seatLocation } = context
	const { locationProvince } = world.locations
	const { code } = PROVINCE_STATUS
	for (let location = 0; location < locationProvince.length; location++) {
		const province = locationProvince[location]
		const status = frame.provinceStatus?.[province] ?? code.stateless
		const seat = seats[province] === 1 && location === seatLocation[province]
		const put = {
			types,
			location,
			subject: -1,
			site: ground.homestead[location],
		}
		if (world.provinces.desolate[province])
			LOCATION_FORMS.place({ ...put, form: "wasteland", reason: "desolate" })
		else if (status === code.uninhabited)
			LOCATION_FORMS.place({ ...put, form: "wild", reason: "unsettled" })
		else if (!settled[province] && !seat)
			LOCATION_FORMS.place({ ...put, form: "wild", reason: "foragers" })
		else
			LOCATION_FORMS.place({
				...put,
				form: seat ? "small_town" : "village",
				reason: "livelihood",
				site: seat ? world.settlementRegions[province] : put.site,
			})
	}
}

// Sorts the baronies that no town, sanctuary or stronghold claimed.
function sortVillages({
	types,
	ground,
	frame,
	world,
}: LocationTypesContext): void {
	for (let location = 0; location < types.form.length; location++) {
		if (LOCATION_FORMS.entryOf({ types, location }).form !== "village") continue
		const people =
			frame.provincePopulation[world.locations.locationProvince[location]] *
			ground.ruralShare[location]
		const put = {
			types,
			location,
			subject: -1,
			site: ground.homestead[location],
		}
		if (ground.quality[location] < POOR_LAND)
			LOCATION_FORMS.place({ ...put, form: "wild", reason: "poor_land" })
		else if (Math.round(people) === 0)
			LOCATION_FORMS.place({ ...put, form: "wild", reason: "emptied" })
		else if (people < HAMLET_PEOPLE)
			LOCATION_FORMS.place({ ...put, form: "hamlet", reason: "livelihood" })
	}
}

function assign(params: AssignLocationTypesParams): LocationTypes {
	const { world, frame, wayOfLife, leaderLevel } = params
	const { locations, provinces, settlementRegions } = world
	const { count, locationProvince, regionLocation } = locations
	const members = Array.from({ length: provinces.count }, (): number[] => [])
	locationProvince.forEach((province, location) => {
		members[province].push(location)
	})
	const status = PROVINCE_STATUS.code
	const types: LocationTypes = {
		form: new Uint8Array(count),
		reason: new Uint8Array(count),
		subject: new Int32Array(count).fill(-1),
		site: new Int32Array(count).fill(-1),
		walled: new Uint8Array(count),
		sacredTo: new Int32Array(count).fill(-1),
	}
	const context: LocationTypesContext = {
		...params,
		types,
		leadingLevel: frame.provinceTechLevel.reduce((a, b) => (b > a ? b : a), 0),
		members,
		seats: provinceSeats({ frame, settlementRegions, leaderLevel }),
		seatLocation: Int32Array.from(settlementRegions, (region) =>
			region >= 0 ? regionLocation[region] : -1,
		),
		settled: Uint8Array.from(provinces.desolate, (desolate, province) =>
			!desolate &&
			frame.provinceStatus?.[province] !== status.uninhabited &&
			!FARMING_WAY_OF_LIFE.foraging({ field: wayOfLife, province })
				? 1
				: 0,
		),
		towns: new Uint8Array(provinces.count),
		capitals: new Map(
			Array.from(frame.nations.values(), ({ capitalProvince, id }) => [
				capitalProvince,
				id,
			]),
		),
	}
	placeCountryside(context)
	placeTowns(context)
	LOCATION_SANCTUARIES.place({ context })
	LOCATION_STRONGHOLDS.place({ context })
	sortVillages(context)
	return types
}

export const LOCATION_TYPES = {
	assign,
	ground: LOCATION_GROUND.of,
	entries: LOCATION_FORMS.entries,
	entryOf: LOCATION_FORMS.entryOf,
	reasonOf: LOCATION_FORMS.reasonOf,
}
