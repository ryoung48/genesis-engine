import { LOCATION_FORMS } from "@/model/history/location-types/forms"
import type { ReadLocationParams } from "@/model/history/location-types/forms/types"
import { LOCATION_RIVALRY } from "@/model/history/location-types/rivalry"
import { LOCATION_ROADS } from "@/model/history/location-types/roads"
import type {
	ChangedLevelParams,
	Claim,
	LocationClaimParams,
	OutclaimedParams,
	PlaceStrongholdsParams,
	ProvinceClaimParams,
	StrongholdContext,
	StrongholdLevelParams,
} from "@/model/history/location-types/strongholds/types"
import { LOCATION_TRIBAL } from "@/model/history/location-types/tribal"
import type { LocationReason } from "@/model/history/location-types/types"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { FRAME } from "@/model/history/world-frame"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { MATH } from "@/model/shared/math/core"

// Leading nations give up castles for border forts first, from about 1530, and
// the rest have followed by about 1730. Town walls come down the same way from
// just before 1800 to the 1870s. Each pair gives the province TL that has
// changed at each leading TL.
const FORTS_BY_LEADER = { domain: [4.2, 4.8], range: [4.2, 2] }
const OPEN_TOWNS_BY_LEADER = { domain: [4.95, 5.8], range: [4.95, 2] }
// From about 900 every province with this many country people to a square
// kilometre has a lord's castle, whatever its neighbours hold.
const LORDS_LEVEL = 3.15
const LORDS_DENSITY = 5
const STRENGTH = {
	war: 6,
	pass: 5,
	crossing: 4,
	border: 3,
	district: 2,
	none: 1,
} as const
// What a castle guards and how populous its nation is add up to its level.
const GUARD: Partial<Record<LocationReason, number>> = {
	capital: 3,
	war: 3,
	pass: 3,
	crossing: 2,
	district: 2,
	border: 1,
}
const LEVEL_SCORES = { second: 3, third: 4 }
// By level, before and after gunpowder.
const CASTLES = ["keep", "castle", "citadel"] as const
const FORTS = ["outpost", "fort", "fortress"] as const
// Multiples of the mean nation's people.
const MIDDLING_POWER = 2
const GREAT_POWER = 4
const CASTLE_TRADITIONS = new Set(
	["castle_keepers", "fortified_strongholds", "fortress_mastery"].map((key) =>
		TRADITION_CATALOG.entries.findIndex((entry) => entry.key === key),
	),
)

function changedLevel({ leadingLevel, change }: ChangedLevelParams): number {
	return leadingLevel < change.domain[0]
		? Number.POSITIVE_INFINITY
		: MATH.piecewise({ ...change, x: leadingLevel })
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

function powers(frame: WorldFrame): Map<number, number> {
	const people = new Map<number, number>()
	frame.provinceNation.forEach((nation, province) => {
		if (nation >= 0)
			people.set(
				nation,
				(people.get(nation) ?? 0) +
					frame.provincePopulation[province] +
					frame.provincePopulationUrban[province],
			)
	})
	const mean =
		Array.from(people.values()).reduce((a, b) => a + b, 0) /
		Math.max(1, people.size)
	return new Map(
		Array.from(people, ([nation, count]) => [
			nation,
			count >= GREAT_POWER * mean ? 2 : count >= MIDDLING_POWER * mean ? 1 : 0,
		]),
	)
}

function levelOf({
	context: { frame, powers },
	claim,
	province,
}: StrongholdLevelParams): number {
	const score =
		(GUARD[claim.reason] ?? 0) +
		(powers.get(frame.provinceNation[province]) ?? 0)
	return score >= LEVEL_SCORES.third ? 2 : score >= LEVEL_SCORES.second ? 1 : 0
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

function lordly({
	context: { frame, world, lordly: age },
	province,
}: ProvinceClaimParams): boolean {
	return (
		age &&
		frame.provincePopulation[province] >=
			LORDS_DENSITY * world.provinces.areaKm2[province]
	)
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
	if (LOCATION_TRIBAL.holds({ frame, province })) return null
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
	const held = lordly({ context, province })
	// Forts line the whole border.
	if (best.strength > STRENGTH.none) return { ...best, kept: fort || held }
	if (castleCulture({ context, province }))
		return {
			...best,
			reason: "castle_culture",
			subject: frame.provinceCulture[province],
			kept: true,
		}
	return held ? { ...best, reason: "lordship", kept: true } : null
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
			form: (frame.provinceTechLevel[province] >= context.fortLevel
				? FORTS
				: CASTLES)[levelOf({ context, claim, province })],
		})
		types.walled[claim.location] = 1
	})
	towns.forEach((town, province) => {
		const location = seatLocation[province]
		if (!town || frame.provinceTechLevel[province] >= context.openLevel) return
		types.walled[location] =
			capitals.has(province) ||
			context.rivals.rival[location] >= 0 ||
			castleCulture({ context, province })
				? 1
				: 0
	})
}

// What a tribal province has to hold, or null where a camp will do.
function tribalClaim({ context, province }: ProvinceClaimParams): Claim | null {
	const { types, members, frame, seats, seatLocation, capitals, settled } =
		context
	const nation = frame.provinceNation[province]
	const capital = capitals.has(province)
	if (nation < 0 || !LOCATION_TRIBAL.holds({ frame, province })) return null
	if (!settled[province] && !capital) return null
	const seat = seatLocation[province]
	const open = members[province].filter((location) => free({ types, location }))
	if (open.length === 0) return null
	const atSeat = (seats[province] === 1 || capital) && open.includes(seat)
	const best = (atSeat ? [seat] : open)
		.map((location) => locationClaim({ context, province, location }))
		.reduce((a, b) => (b.strength > a.strength ? b : a))
	if (capital && atSeat)
		return {
			...best,
			reason: "capital",
			subject: nation,
			site: context.world.settlementRegions[province],
			strength: STRENGTH.war,
			kept: true,
		}
	if (best.strength >= STRENGTH.crossing) return { ...best, kept: true }
	if (castleCulture({ context, province }))
		return {
			...best,
			reason: "castle_culture",
			subject: frame.provinceCulture[province],
			kept: true,
		}
	return best.reason === "border" ? best : null
}

// Camps stand among the people, and strongholds at what they guard.
function placeTribes(context: StrongholdContext): void {
	const { types, members, frame, ground, settled, seats } = context
	const claims = members.map((_, province) =>
		tribalClaim({ context, province }),
	)
	members.forEach((locations, province) => {
		const claim = claims[province]
		if (claim && !outclaimed({ context, claims, province })) {
			LOCATION_FORMS.place({ types, ...claim, form: "tribal_stronghold" })
			return
		}
		if (!settled[province] || !LOCATION_TRIBAL.holds({ frame, province }))
			return
		const open = locations.filter((location) => free({ types, location }))
		if (open.length === 0) return
		const nation = frame.provinceNation[province]
		const seat = context.seatLocation[province]
		const location =
			seats[province] && open.includes(seat)
				? seat
				: open.reduce((a, b) =>
						ground.ruralShare[b] > ground.ruralShare[a] ? b : a,
					)
		LOCATION_FORMS.place({
			types,
			location,
			form: "tribal_camp",
			reason: nation >= 0 ? "tribe" : "stateless",
			subject: nation >= 0 ? nation : frame.provinceCulture[province],
			site:
				location === seat && seats[province]
					? context.world.settlementRegions[province]
					: ground.homestead[location],
		})
	})
}

function place({ context }: PlaceStrongholdsParams): void {
	const { frame, world, leadingLevel } = context
	const strongholds: StrongholdContext = {
		...context,
		landmarks: LOCATION_ROADS.landmarks({ world, routes: frame.routes }),
		rivals: LOCATION_RIVALRY.borders({ frame, locations: world.locations }),
		fortLevel: changedLevel({ leadingLevel, change: FORTS_BY_LEADER }),
		openLevel: changedLevel({ leadingLevel, change: OPEN_TOWNS_BY_LEADER }),
		lordly: leadingLevel >= LORDS_LEVEL,
		powers: powers(frame),
		districts: new Set(FRAME.directReports({ frame }).map(({ seat }) => seat)),
	}
	placeCastles(strongholds)
	placeTribes(strongholds)
}

export const LOCATION_STRONGHOLDS = { place }
