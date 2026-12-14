import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { MATH } from "@/model/shared/math/core"
import { TIMING } from "@/model/shared/timing"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type {
	HolySitesReport,
	HolySitesReportParams,
	SizeSummary,
	SizesParams,
} from "@/test/history-run/report/religion-placement/holy-sites/types"

const HEAD_GROUP = RELIGION_DOCTRINE.groups.findIndex(
	(group) => group.name === "head_of_faith",
)

function summarizeSizes({ nations, size }: SizesParams): SizeSummary {
	const sorted = nations.map((nation) => size[nation]).sort((a, b) => a - b)
	return sorted.length === 0
		? { min: 0, median: 0, max: 0 }
		: {
				min: sorted[0],
				median: sorted[Math.floor(sorted.length / 2)],
				max: sorted[sorted.length - 1],
			}
}

function holySites({ world }: HolySitesReportParams): HolySitesReport {
	const { holySites: sites, religions, nations, theocracyPlacement } = world
	if (
		!sites ||
		!religions ||
		!nations ||
		!nations.governmentType ||
		!theocracyPlacement ||
		!world.religionTypes ||
		!world.religionFamilies
	)
		throw new Error("World has no holy sites")
	const per = HOLY_SITES.sitesPerReligion
	const count = religions.count
	const histogram = new Array<number>(per + 1).fill(0)
	const siteSets: Set<number>[] = []
	let slots = 0
	let inside = 0
	let wild = 0
	const familiesOfSite = new Map<number, Set<number>>()
	for (let religion = 0; religion < count; religion++) {
		const set = new Set<number>()
		for (let slot = 0; slot < per; slot++) {
			const province = sites.sites[religion * per + slot]
			if (province < 0) continue
			set.add(province)
			slots++
			if (religions.assignment[province] === religion) inside++
			const families = familiesOfSite.get(province) ?? new Set<number>()
			families.add(world.religionFamilies[religion])
			familiesOfSite.set(province, families)
		}
		histogram[set.size]++
		siteSets.push(set)
		if (sites.wild.slice(religion * per, (religion + 1) * per).some(Boolean))
			wild++
	}
	const byFamily = new Map<number, number[]>()
	for (let religion = 0; religion < count; religion++) {
		const family = world.religionFamilies[religion]
		byFamily.set(family, [...(byFamily.get(family) ?? []), religion])
	}
	const coreSizes: number[] = []
	for (const members of byFamily.values()) {
		if (members.length < 2) continue
		const shared = [...siteSets[members[0]]].filter((province) =>
			members.every((religion) => siteSets[religion].has(province)),
		)
		coreSizes.push(shared.length)
	}
	const doctrine = RELIGION_DOCTRINE.of({
		religionTypes: world.religionTypes,
		religionFamilies: world.religionFamilies,
		forager: sites.forager,
		seed: world.params.seed,
	})
	const width = RELIGION_DOCTRINE.groups.length
	const doctrineHeadHistogram: Record<string, number> = {}
	for (let religion = 0; religion < count; religion++) {
		const option =
			RELIGION_DOCTRINE.groups[HEAD_GROUP].options[
				doctrine.options[religion * width + HEAD_GROUP]
			]
		doctrineHeadHistogram[option] = (doctrineHeadHistogram[option] ?? 0) + 1
	}
	const kinds = { none: 0, spiritual: 0, temporal: 0 }
	for (const kind of sites.headKind)
		kinds[
			kind === HOLY_SITES.headKind.spiritual
				? "spiritual"
				: kind === HOLY_SITES.headKind.temporal
					? "temporal"
					: "none"
		]++

	const { seeds, size, governmentType } = nations
	const landedSeats = new Set(
		Array.from(sites.religiousSeat).filter((_, religion) =>
			Boolean(sites.landed[religion]),
		),
	)
	const theocracies = Array.from(seeds.keys()).filter(
		(nation) =>
			GOVERNMENT_CATALOG.familyOfIndex(governmentType[seeds[nation]]) ===
			"theocracy",
	)
	const familyShares = GOVERNMENT_TABLES.familyShares({
		leadingTechLevel: world.params.targetTechLevel,
	})
	const quota = MATH.apportion({
		shares: familyShares.map(({ share }) => share),
		total: nations.count,
	})[familyShares.findIndex(({ column }) => column === "theocracy")]
	const headed = count - (doctrineHeadHistogram.none ?? 0)
	const foragerReligions = Array.from(sites.forager.keys()).filter(
		(religion) => sites.forager[religion],
	)
	const foragerSites = foragerReligions.map(
		(religion) => siteSets[religion].size,
	)
	let holySees = 0
	let otherSeats = 0
	sites.headKind.forEach((kind, religion) => {
		if (kind !== HOLY_SITES.headKind.spiritual) return
		if (sites.landed[religion]) holySees++
		else otherSeats++
	})
	const timing = TIMING.flatten(world.timings ?? []).find(
		(entry) => entry.Stage === "holy sites",
	)
	return {
		religions: count,
		sitesPerReligion: { histogram, mean: slots / count },
		shareInsideOwnLand: inside / Math.max(1, slots),
		multiReligionFamilies: coreSizes.length,
		meanFamilyCoreSize:
			coreSizes.reduce((a, b) => a + b, 0) / Math.max(1, coreSizes.length),
		crossFamilyShare:
			[...familiesOfSite.values()].filter((families) => families.size > 1)
				.length / Math.max(1, familiesOfSite.size),
		wildShare: wild / count,
		doctrineHeadHistogram,
		headKindHistogram: kinds,
		seats: sites.religiousSeat.filter((seat) => seat >= 0).length,
		doctrineHeadShare: headed / Math.max(1, count),
		holySees,
		otherSeats,
		theocracy: {
			realms: theocracies.length,
			quota,
			onLandedSeat: theocracies.filter((nation) =>
				landedSeats.has(seeds[nation]),
			).length,
			sizes: summarizeSizes({ nations: theocracies, size }),
		},
		placement: {
			matched: theocracyPlacement.matched.length,
			skipped: theocracyPlacement.skipped.length,
			unmatchedPending: theocracyPlacement.unmatched.length,
		},
		forager: {
			religions: foragerReligions.length,
			meanSites:
				foragerSites.reduce((a, b) => a + b, 0) /
				Math.max(1, foragerReligions.length),
			shareWithSite:
				foragerSites.filter((sitesHeld) => sitesHeld >= 1).length /
				Math.max(1, foragerReligions.length),
		},
		holySiteStageMs: timing?.ms ?? null,
	}
}

export const HOLY_SITES_REPORT = { holySites }
