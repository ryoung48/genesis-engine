import { LOCATION_FORMS } from "@/model/history/location-types/forms"
import type { ReadLocationParams } from "@/model/history/location-types/forms/types"
import { LOCATION_RIVALRY } from "@/model/history/location-types/rivalry"
import { LOCATION_ROADS } from "@/model/history/location-types/roads"
import type {
	Claim,
	LocationClaimParams,
	OutclaimedParams,
	PlaceStrongholdsParams,
	ProvinceClaimParams,
	StrongholdContext,
} from "@/model/history/location-types/strongholds/types"
import type { LocationTypesContext } from "@/model/history/location-types/types"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { FRAME } from "@/model/history/world-frame"
import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

// Leading nations give up castles for border forts first, around 1700, and the
// rest have followed by the 1800s: the province TL that does so at each leading
// TL.
const FORT_LEADERS = [4.6, 5.2]
const FORT_LEVELS = [5, 2]
const STRENGTH = {
	war: 6,
	pass: 5,
	crossing: 4,
	border: 3,
	district: 2,
	none: 1,
} as const
const CASTLE_TRADITIONS = new Set(
	["castle_keepers", "fortified_strongholds", "fortress_mastery"].map((key) =>
		TRADITION_CATALOG.entries.findIndex((entry) => entry.key === key),
	),
)

function fortLevel({ leadingLevel }: LocationTypesContext): number {
	return leadingLevel < FORT_LEADERS[0]
		? Number.POSITIVE_INFINITY
		: MATH.piecewise({
				domain: FORT_LEADERS,
				range: FORT_LEVELS,
				x: leadingLevel,
			})
}

function castleCulture({
	context: { frame, world },
	province,
}: ProvinceClaimParams): boolean {
	const culture = frame.provinceCulture[province]
	const { slots } = CULTURE_TRADITIONS
	return (
		culture >= 0 &&
		world.cultureTraditions.traditions
			.subarray(culture * slots, (culture + 1) * slots)
			.some((tradition) => CASTLE_TRADITIONS.has(tradition))
	)
}

function tribal({
	context: { frame },
	province,
}: ProvinceClaimParams): boolean {
	const nation = frame.nations.get(frame.provinceNation[province])
	return GOVERNMENT_CATALOG.familyOf(nation?.government ?? null) === "tribal"
}

function locationClaim({
	context,
	province,
	location,
}: LocationClaimParams): Claim {
	const { world, ground, landmarks, rivals, seats, seatLocation } = context
	const atSeat = seats[province] === 1 && location === seatLocation[province]
	const { summit } = ground
	const rival = rivals.rival[location]
	const claim = (
		found: Pick<Claim, "reason" | "strength" | "subject" | "site">,
	): Claim => ({
		...found,
		location,
		site: atSeat ? world.settlementRegions[province] : found.site,
		kept: false,
	})
	if (rivals.war[location])
		return claim({
			reason: "war",
			strength: STRENGTH.war,
			subject: rival,
			site: summit[location],
		})
	if (landmarks.pass[location] >= 0)
		return claim({
			reason: "pass",
			strength: STRENGTH.pass,
			subject: province,
			site: landmarks.pass[location],
		})
	if (landmarks.crossing[location] >= 0)
		return claim({
			reason: "crossing",
			strength: STRENGTH.crossing,
			subject: world.rivers.riverId[landmarks.crossing[location]],
			site: landmarks.crossing[location],
		})
	if (rival >= 0)
		return claim({
			reason: "border",
			strength: STRENGTH.border,
			subject: rival,
			site: summit[location],
		})
	const district =
		location === seatLocation[province] && context.districts.has(province)
	return claim({
		reason: district ? "district" : "old_town",
		strength: district ? STRENGTH.district : STRENGTH.none,
		subject: province,
		site: summit[location],
	})
}

function free({ types, location }: ReadLocationParams): boolean {
	return LOCATION_FORMS.entryOf({ types, location }).type === "village"
}

// The one place in the province with the best case for a castle.
function provinceClaim({
	context,
	province,
}: ProvinceClaimParams): Claim | null {
	const { types, members, frame, seats, seatLocation, capitals, settled } =
		context
	const nation = frame.provinceNation[province]
	if (nation < 0 || tribal({ context, province })) return null
	const seat = seatLocation[province]
	const capital = capitals.has(province)
	if (!settled[province] && !capital) return null
	const fort = frame.provinceTechLevel[province] >= context.fortLevel
	const seatFree = seat >= 0 && free({ types, location: seat })
	if (capital && seatFree)
		return {
			...locationClaim({ context, province, location: seat }),
			reason: "capital",
			subject: nation,
			strength: STRENGTH.war,
			kept: true,
		}
	if (!fort && seats[province] && seatFree)
		return {
			...locationClaim({ context, province, location: seat }),
			kept: true,
		}
	const claims = members[province]
		.filter(
			(location) =>
				free({ types, location }) && !(seats[province] && location === seat),
		)
		.map((location) => locationClaim({ context, province, location }))
		.filter(({ reason }) =>
			fort ? reason === "war" || reason === "border" : true,
		)
	if (claims.length === 0) return null
	const best = claims.reduce((a, b) => (b.strength > a.strength ? b : a))
	if (best.strength > STRENGTH.none) return best
	return castleCulture({ context, province })
		? {
				...best,
				reason: "castle_culture",
				subject: frame.provinceCulture[province],
				kept: true,
			}
		: null
}

function outclaimed({
	context: { world, frame },
	claims,
	province,
}: OutclaimedParams): boolean {
	const { adjOffset, adjList } = world.provinces
	const own = claims[province]
	if (!own || own.kept) return false
	for (let i = adjOffset[province]; i < adjOffset[province + 1]; i++) {
		const other = adjList[i]
		const claim = claims[other]
		if (
			!claim ||
			frame.provinceNation[other] !== frame.provinceNation[province]
		)
			continue
		if (
			claim.strength > own.strength ||
			(claim.strength === own.strength && (claim.kept || other < province))
		)
			return true
	}
	return false
}

function placeCastles(context: StrongholdContext): void {
	const { types, members, frame, capitals, seatLocation, towns } = context
	const claims = members.map((_, province) =>
		provinceClaim({ context, province }),
	)
	claims.forEach((claim, province) => {
		if (!claim || outclaimed({ context, claims, province })) return
		LOCATION_FORMS.place({
			types,
			...claim,
			form:
				frame.provinceTechLevel[province] >= context.fortLevel
					? "fort"
					: "castle",
		})
		types.walled[claim.location] = 1
	})
	towns.forEach((town, province) => {
		const location = seatLocation[province]
		if (!town || frame.provinceTechLevel[province] >= context.fortLevel) return
		types.walled[location] =
			capitals.has(province) ||
			context.rivals.rival[location] >= 0 ||
			castleCulture({ context, province })
				? 1
				: 0
	})
}

function placeHolds(context: StrongholdContext): void {
	const { types, members, frame, ground, settled, capitals } = context
	members.forEach((locations, province) => {
		const nation = frame.provinceNation[province]
		const capital = capitals.has(province)
		if (nation >= 0 && !tribal({ context, province })) return
		if (!settled[province] && !capital) return
		const seat = context.seatLocation[province]
		const open = locations.filter((location) => free({ types, location }))
		if (open.length === 0) return
		const location =
			(context.seats[province] || capital) && open.includes(seat)
				? seat
				: open.reduce((a, b) =>
						ground.ruralShare[b] > ground.ruralShare[a] ? b : a,
					)
		LOCATION_FORMS.place({
			types,
			location,
			form: "hold",
			reason: capital ? "capital" : nation >= 0 ? "tribe" : "stateless",
			subject: nation >= 0 ? nation : frame.provinceCulture[province],
			site:
				location === seat
					? context.world.settlementRegions[province]
					: ground.homestead[location],
		})
	})
}

function place({ context }: PlaceStrongholdsParams): void {
	const { frame, world } = context
	const strongholds: StrongholdContext = {
		...context,
		landmarks: LOCATION_ROADS.landmarks({ world, routes: frame.routes }),
		rivals: LOCATION_RIVALRY.borders({ frame, locations: world.locations }),
		fortLevel: fortLevel(context),
		districts: new Set(FRAME.directReports({ frame }).map(({ seat }) => seat)),
	}
	placeCastles(strongholds)
	placeHolds(strongholds)
}

export const LOCATION_STRONGHOLDS = { place }
