import type {
	FoundersParams,
	HeadRealmParams,
	HeadSeat,
	HolySites,
	InhabitedMembersParams,
	LandedParams,
	MeanElevationParams,
	PlaceHolySitesParams,
	RankedSites,
	RankSitesParams,
	SeatOrderParams,
	SeatParams,
	SiteContext,
	SpacedSites,
	SpacedSitesParams,
	WildSiteParams,
} from "@/model/history/sim/religion/holy-sites/types"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import { SPACING } from "@/model/shared/spacing"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { MIGRATION } from "@/model/society/migration"

const SITES_PER_RELIGION = 5
const EMINENT_SITES = 2
const FORAGER_SITES = 2
const FORAGER_SPACING_FACTOR = 2
const FAMILY_CORE_SITES = 2
const WILD_SITE_SHARE = 0.15
const WILD_CHANNEL = 4112
const FOUNDING_WEIGHT = 1
const CRADLE_WEIGHT = 0.5
const RELIEF_WEIGHT = 0.25
const INLAND_WEIGHT = 0.6
const CAPITAL_WEIGHT = 1
const OCEAN_ACCESS = 2
const HEAD_KIND = { none: 0, spiritual: 1, temporal: 2 } as const
const HEAD_GROUP = RELIGION_DOCTRINE.groups.findIndex(
	(group) => group.name === "head_of_faith",
)

function meanElevation({
	provinces,
	elevationKm,
}: MeanElevationParams): Float32Array {
	const total = new Float64Array(provinces.count)
	const regions = new Int32Array(provinces.count)
	for (let region = 0; region < provinces.regionProvince.length; region++) {
		const province = provinces.regionProvince[region]
		if (province < 0) continue
		total[province] += elevationKm[region]
		regions[province]++
	}
	return Float32Array.from(total, (sum, province) =>
		regions[province] > 0 ? sum / regions[province] : 0,
	)
}

function inhabitedMembers({
	context,
	religion,
	forager,
}: InhabitedMembersParams): number[] {
	return context.members[religion].filter(
		(province) =>
			context.inhabited[province] &&
			Boolean(context.foraging[province]) === forager,
	)
}

function rankSites({
	context,
	religion,
	forager,
}: RankSitesParams): RankedSites {
	const { params, cradles } = context
	const eligible = inhabitedMembers({ context, religion, forager })
	const prominence = forager
		? params.population.population
		: params.urbanPopulation
	let maxProminence = 0
	let relief = -1
	for (const province of eligible) {
		maxProminence = Math.max(maxProminence, prominence[province])
		if (
			relief < 0 ||
			context.meanElevation[province] > context.meanElevation[relief]
		)
			relief = province
	}
	const source = params.placement.religions.seeds[religion]
	const sanctity = new Map<number, number>()
	for (const province of eligible)
		sanctity.set(
			province,
			(maxProminence > 0 ? prominence[province] / maxProminence : 0) +
				FOUNDING_WEIGHT * Number(!forager && province === source) +
				CRADLE_WEIGHT * Number(cradles.has(province)) +
				RELIEF_WEIGHT * Number(province === relief),
		)
	const ranked = eligible.sort(
		(a, b) =>
			(sanctity.get(b) as number) - (sanctity.get(a) as number) || a - b,
	)
	return { ranked, sanctity }
}

function spacedSites({
	context,
	ranked,
	core,
	spacingFactor,
}: SpacedSitesParams): SpacedSites {
	const { params } = context
	const { provinces, r_xyz } = params
	const pool = ranked.filter((province) => !core.includes(province))
	const position = (province: number) =>
		VEC3.at({ xyz: r_xyz, cell: provinces.seeds[province] })
	const retained = SPACING.greedy({
		ordered: pool,
		existing: core,
		position,
		spacingKm: (province) =>
			spacingFactor *
			RELIGION_PLACEMENT.citySpacingKm({
				techLevel: params.population.techLevel,
				province,
			}),
		forced: () => false,
		radiusKm: params.planetRadiusKm,
	})
	return {
		spaced: pool.filter((_, index) => retained[index]),
		rest: pool.filter((_, index) => !retained[index]),
	}
}

function wildSite({ context, religion, sites }: WildSiteParams): number {
	const { params, inhabited, foraging, meanElevation: elevation } = context
	const { provinces } = params
	const { assignment } = params.placement.religions
	let best = -1
	for (const province of context.members[religion])
		for (
			let j = provinces.adjOffset[province];
			j < provinces.adjOffset[province + 1];
			j++
		) {
			const near = provinces.adjList[j]
			if (
				assignment[near] === religion ||
				!inhabited[near] ||
				!foraging[near] ||
				sites.includes(near)
			)
				continue
			if (
				best < 0 ||
				elevation[near] > elevation[best] ||
				(elevation[near] === elevation[best] && near < best)
			)
				best = near
		}
	return best
}

function founders({ placement, context }: FoundersParams): Set<number> {
	const { religions, religionFamilies, diagnostics } = placement
	const founded = new Set(
		diagnostics.candidates
			.filter((candidate) => candidate.outcome === "founded")
			.map((candidate) => candidate.province),
	)
	const settledRank = (religion: number) =>
		inhabitedMembers({ context, religion, forager: false }).length > 0
			? 2
			: inhabitedMembers({ context, religion, forager: true }).length > 0
				? 1
				: 0
	const founderOfFamily = new Map<number, number>()
	for (let religion = 0; religion < religions.count; religion++) {
		const rank = settledRank(religion)
		if (rank === 0) continue
		const family = religionFamilies[religion]
		const current = founderOfFamily.get(family)
		const currentRank = current === undefined ? -1 : settledRank(current)
		if (
			current === undefined ||
			rank > currentRank ||
			(rank === currentRank &&
				!founded.has(religions.seeds[current as number]) &&
				founded.has(religions.seeds[religion]))
		)
			founderOfFamily.set(family, religion)
	}
	return new Set(founderOfFamily.values())
}

function headRealm({ context, religion }: HeadRealmParams): number {
	const { params } = context
	const { nations } = params
	const held = new Map<number, number>()
	for (const province of context.members[religion]) {
		const nation = nations.assignment[province]
		if (nation < 0 || (nations.nationColonizer?.[nation] ?? -1) >= 0) continue
		held.set(nation, (held.get(nation) ?? 0) + 1)
	}
	let best = -1
	for (const [nation, count] of held)
		if (
			best < 0 ||
			count > (held.get(best) as number) ||
			(count === held.get(best) && nation < best)
		)
			best = nation
	return best
}

function headSeat({
	context,
	religion,
	sites,
	sanctity,
	theocracyCapitals,
	head,
}: SeatParams): HeadSeat {
	const none = { seat: -1, realm: -1, kind: HEAD_KIND.none }
	const { params } = context
	if (head === "temporal") {
		const realm = headRealm({ context, religion })
		return realm < 0
			? none
			: {
					seat: params.nations.seeds[realm],
					realm,
					kind: HEAD_KIND.temporal,
				}
	}
	if (head !== "spiritual") return none
	let seat = -1
	let bestScore = -Infinity
	for (const province of sites) {
		if (params.placement.religions.assignment[province] !== religion) continue
		const score =
			(sanctity.get(province) as number) +
			INLAND_WEIGHT *
				Number(params.provinces.waterAccess[province] !== OCEAN_ACCESS) +
			CAPITAL_WEIGHT * Number(theocracyCapitals.has(province))
		if (score > bestScore || (score === bestScore && province < seat)) {
			seat = province
			bestScore = score
		}
	}
	return seat < 0
		? none
		: {
				seat,
				realm: -1,
				kind: HEAD_KIND.spiritual,
			}
}

function place(params: PlaceHolySitesParams): HolySites {
	const {
		placement,
		provinces,
		population,
		wayOfLife,
		theocracyCapitals,
		seed,
	} = params
	const { religions, religionFamilies } = placement
	const count = religions.count
	const inhabited = Uint8Array.from(population.population, (people) =>
		people > 0 ? 1 : 0,
	)
	const foraging = Uint8Array.from(
		{ length: provinces.count },
		(_, province) =>
			inhabited[province] &&
			FARMING_WAY_OF_LIFE.foraging({ field: wayOfLife, province })
				? 1
				: 0,
	)
	const members: number[][] = Array.from({ length: count }, (): number[] => [])
	for (let province = 0; province < provinces.count; province++) {
		const religion = religions.assignment[province]
		if (religion >= 0) members[religion].push(province)
	}
	const context: SiteContext = {
		params,
		inhabited,
		foraging,
		meanElevation: meanElevation({
			provinces,
			elevationKm: params.elevationKm,
		}),
		cradles: new Set(
			MIGRATION.activeCradles({
				cradles: population.cradles ?? [],
				year: population.startYear,
			}),
		),
		members,
	}

	const foundingReligions = founders({ placement, context })
	const settled = Array.from(
		{ length: count },
		(_, religion) =>
			inhabitedMembers({ context, religion, forager: false }).length > 0,
	)
	const order = [
		...Array.from({ length: count }, (_, religion) => religion).filter(
			(religion) => foundingReligions.has(religion),
		),
		...Array.from({ length: count }, (_, religion) => religion).filter(
			(religion) => !foundingReligions.has(religion),
		),
	]
	const sites = new Int32Array(count * SITES_PER_RELIGION).fill(-1)
	const eminent = new Uint8Array(count * SITES_PER_RELIGION)
	const wild = new Uint8Array(count * SITES_PER_RELIGION)
	const siteLists: number[][] = Array.from(
		{ length: count },
		(): number[] => [],
	)
	const sanctities: Map<number, number>[] = []
	const coreOfFamily = new Map<number, number[]>()
	for (const religion of order) {
		const forager = !settled[religion]
		const { ranked, sanctity } = rankSites({ context, religion, forager })
		sanctities[religion] = sanctity
		const family = religionFamilies[religion]
		const core =
			forager || foundingReligions.has(religion)
				? []
				: (coreOfFamily.get(family) ?? [])
		const picked = spacedSites({
			context,
			ranked,
			core,
			spacingFactor: forager ? FORAGER_SPACING_FACTOR : 1,
		})
		const list = [
			...core,
			...(forager
				? picked.spaced.slice(0, FORAGER_SITES)
				: [...picked.spaced, ...picked.rest].slice(
						0,
						SITES_PER_RELIGION - core.length,
					)),
		]
		if (foundingReligions.has(religion))
			coreOfFamily.set(family, list.slice(0, FAMILY_CORE_SITES))
		if (
			!forager &&
			HASH.unit({
				seed,
				channel: WILD_CHANNEL,
				salt: religions.seeds[religion],
			}) < WILD_SITE_SHARE
		) {
			const wildAt = wildSite({ context, religion, sites: list })
			if (wildAt >= 0) {
				const slot = Math.min(list.length, SITES_PER_RELIGION - 1)
				list[slot] = wildAt
				wild[religion * SITES_PER_RELIGION + slot] = 1
			}
		}
		siteLists[religion] = list
		list.forEach((province, slot) => {
			sites[religion * SITES_PER_RELIGION + slot] = province
			eminent[religion * SITES_PER_RELIGION + slot] = Number(
				!forager && slot < EMINENT_SITES,
			)
		})
	}

	const forager = Uint8Array.from(settled, (isSettled) => (isSettled ? 0 : 1))
	const doctrine = RELIGION_DOCTRINE.of({
		religionTypes: placement.religionTypes,
		religionFamilies,
		forager,
		seed,
	})
	const width = RELIGION_DOCTRINE.groups.length
	const headOptions = RELIGION_DOCTRINE.groups[HEAD_GROUP].options
	const religiousSeat = new Int32Array(count).fill(-1)
	const headRealmOf = new Int32Array(count).fill(-1)
	const headKind = new Uint8Array(count)
	for (let religion = 0; religion < count; religion++) {
		if (!settled[religion]) continue
		const seat = headSeat({
			context,
			religion,
			sites: siteLists[religion],
			sanctity: sanctities[religion],
			theocracyCapitals,
			head: headOptions[doctrine.options[religion * width + HEAD_GROUP]],
		})
		religiousSeat[religion] = seat.seat
		headRealmOf[religion] = seat.realm
		headKind[religion] = seat.kind
	}
	return {
		sites,
		eminent,
		wild,
		religiousSeat,
		headRealm: headRealmOf,
		headKind,
		landed: new Uint8Array(count),
		forager,
	}
}

function seatOrder({ holySites, placement }: SeatOrderParams): number[] {
	const sizes = new Int32Array(placement.religions.count)
	for (const religion of placement.religions.assignment)
		if (religion >= 0) sizes[religion]++
	return Array.from(holySites.headKind.keys())
		.filter((religion) => holySites.headKind[religion] === HEAD_KIND.spiritual)
		.sort((a, b) => sizes[b] - sizes[a] || a - b)
		.map((religion) => holySites.religiousSeat[religion])
}

function landed({ holySites, nations }: LandedParams): Uint8Array {
	return Uint8Array.from(holySites.headKind, (kind, religion) => {
		if (kind !== HEAD_KIND.spiritual) return 0
		const seat = holySites.religiousSeat[religion]
		const nation = nations.assignment[seat]
		return nation >= 0 &&
			nations.seeds[nation] === seat &&
			GOVERNMENT_CATALOG.familyOfIndex(nations.governmentType[seat]) ===
				"theocracy"
			? 1
			: 0
	})
}

export const HOLY_SITES = {
	place,
	seatOrder,
	landed,
	sitesPerReligion: SITES_PER_RELIGION,
	headKind: HEAD_KIND,
}
