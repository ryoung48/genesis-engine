import { GOVERNMENT_ELIGIBILITY } from "@/model/history/sim/nations/government/eligibility"
import type {
	AssignGovernmentParams,
	AssignTypesParams,
	FixGovernmentParams,
	FrontierGovernmentParams,
	GovernmentInputs,
	GovernmentRealm,
	GovernmentSwapParams,
	ProvinceGovernmentsParams,
	RerollGovernmentParams,
	TribalDrawParams,
	TribalWeightParams,
} from "@/model/history/sim/nations/government/types"
import { STATELESS_FRONTIER } from "@/model/history/sim/nations/stateless-frontier"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

const TRIBAL_FEDERATION_THRESHOLD = 125
const GOVERNMENT_SEED_OFFSET = 7919
const QUOTA_PRIORITY: GovernmentType[] = ["monastic_state"]
const TRIBAL_DRAW_SEED_OFFSET = 31337
const TRIBAL_SIZE_PRIORS = [
	[1, 0.72],
	[4, 0.55],
	[9, 0.28],
	[24, 0.1],
	[49, 0.03],
	[99, 0.01],
]
const TRIBAL_BASE_WEIGHT = 0.44 * 0.45
const TRIBAL_SIZE_WEIGHT = 0.55
const TRIBAL_FRONTIER_WEIGHT = 0.8
const TRIBAL_CORE_PENALTY = 0.35
const TRIBAL_MIN_WEIGHT = 0.01

function tribalWeight({ size, wave }: TribalWeightParams): number {
	const prior =
		TRIBAL_SIZE_PRIORS.find(([maxSize]) => size <= maxSize)?.[1] ?? 0
	const settlement =
		wave < 0
			? 0
			: TRIBAL_FRONTIER_WEIGHT * wave ** 2 -
				TRIBAL_CORE_PENALTY * (1 - wave) ** 2
	return Math.max(
		TRIBAL_MIN_WEIGHT,
		TRIBAL_BASE_WEIGHT + TRIBAL_SIZE_WEIGHT * prior + settlement,
	)
}

function drawTribal({
	realms,
	count,
	migrationWave,
	seed,
}: TribalDrawParams): GovernmentRealm[] {
	let ranks: Float32Array | null = null
	if (migrationWave) {
		const capitals = new Uint8Array(migrationWave.length)
		for (const { capital } of realms) capitals[capital] = 1
		ranks = MATH.maskedRanks({ values: migrationWave, mask: capitals })
	}
	return RNG.createRng({ seed: seed + TRIBAL_DRAW_SEED_OFFSET }).weightedSample(
		realms.map((realm) => ({
			v: realm,
			w: tribalWeight({
				size: realm.size,
				wave: ranks?.[realm.capital] ?? -1,
			}),
		})),
		count,
	)
}

function shuffledRealms({ seeds, size, waterAccess, seed }: GovernmentInputs) {
	return RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET }).shuffle(
		Array.from(seeds, (capital, nation) => ({
			nation,
			capital,
			size: size[nation],
			waterAccess: waterAccess[capital],
		})),
	)
}

function assignTypes({
	realms,
	family,
	leadingTechLevel,
	result,
	constraints,
}: AssignTypesParams): void {
	const shares = GOVERNMENT_TABLES.typeShares({ family, leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: realms.length,
	})
	const remaining = new Set(realms)
	for (const type of QUOTA_PRIORITY) {
		const i = shares.findIndex(({ column }) => column === type)
		if (i < 0) continue
		for (const realm of remaining) {
			if (quotas[i] <= 0) break
			if (
				!GOVERNMENT_ELIGIBILITY.allowsAssignment({
					realm,
					type,
					techLevel: leadingTechLevel,
					constraints,
				})
			)
				continue
			result[realm.nation] = GOVERNMENT_CATALOG.indexOf(type)
			quotas[i]--
			remaining.delete(realm)
		}
	}
	for (const realm of remaining) {
		let best = -1
		for (const [i, { column }] of shares.entries()) {
			if (
				!GOVERNMENT_ELIGIBILITY.allowsAssignment({
					realm,
					type: column,
					techLevel: leadingTechLevel,
					constraints,
				})
			)
				continue
			if (
				best < 0 ||
				quotas[i] > quotas[best] ||
				(quotas[i] === 0 &&
					quotas[best] === 0 &&
					shares[i].share > shares[best].share)
			)
				best = i
		}
		result[realm.nation] = GOVERNMENT_CATALOG.indexOf(shares[best].column)
		quotas[best] = Math.max(0, quotas[best] - 1)
	}
}

function assign(params: AssignGovernmentParams): Uint8Array {
	const { leadingTechLevel, migrationWave, constraints } = params
	const realms = shuffledRealms(params)
	const remaining = new Set(realms)
	const shares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: remaining.size,
	})
	const result = new Uint8Array(realms.length)
	const forced = realms.filter(
		({ nation }) => constraints?.forcedTribal[nation],
	)
	const order: GovernmentFamily[] = [
		"tribal",
		"theocracy",
		"republic",
		"monarchy",
	]
	for (const family of order) {
		const quota = quotas[shares.findIndex(({ column }) => column === family)]
		const eligible = Array.from(remaining).filter((realm) =>
			GOVERNMENT_TABLES.typeShares({ family, leadingTechLevel }).some(
				({ column, share }) =>
					share > 0 &&
					GOVERNMENT_ELIGIBILITY.allowsAssignment({
						realm,
						type: column,
						techLevel: leadingTechLevel,
						constraints,
					}),
			),
		)
		if (family === "republic")
			eligible.sort((a, b) => b.waterAccess - a.waterAccess)
		const group = new Set(
			family === "tribal"
				? [
						...forced,
						...drawTribal({
							realms: eligible.filter((realm) => !forced.includes(realm)),
							count: Math.max(0, quota - forced.length),
							migrationWave,
							seed: params.seed,
						}),
					]
				: family === "monarchy"
					? eligible
					: eligible.slice(0, quota),
		)
		assignTypes({
			realms: realms.filter((realm) => group.has(realm)),
			family,
			leadingTechLevel,
			result,
			constraints,
		})
		for (const realm of group) remaining.delete(realm)
	}
	return result
}

function swap({
	realm,
	partners,
	tribalPartner,
	types,
	techLevel,
}: GovernmentSwapParams): boolean {
	const type = GOVERNMENT_CATALOG.types[types[realm.nation]]
	const partner = partners.find((candidate) => {
		const index = types[candidate.nation]
		return (
			(GOVERNMENT_CATALOG.familyOfIndex(index) === "tribal") ===
				tribalPartner &&
			GOVERNMENT_ELIGIBILITY.allowsCapitalType({
				realm: candidate,
				type,
				techLevel: techLevel[candidate.capital],
			}) &&
			GOVERNMENT_ELIGIBILITY.allowsCapitalType({
				realm,
				type: GOVERNMENT_CATALOG.types[index],
				techLevel: techLevel[realm.capital],
			})
		)
	})
	if (!partner) return false
	;[types[realm.nation], types[partner.nation]] = [
		types[partner.nation],
		types[realm.nation],
	]
	return true
}

function reroll({
	realm,
	capitalTechLevel,
	leadingTechLevel,
	colony,
	colonizer,
	rng,
}: RerollGovernmentParams): GovernmentType {
	const families = colony
		? [{ column: "colonial" as const, share: 1 }]
		: GOVERNMENT_TABLES.familyShares({
				leadingTechLevel: capitalTechLevel,
			}).filter(({ column }) =>
				column === "tribal"
					? !colonizer &&
						capitalTechLevel < GOVERNMENT_ELIGIBILITY.tribalCeiling
					: colonizer || capitalTechLevel >= GOVERNMENT_ELIGIBILITY.tribalFloor,
			)
	const eligible = families
		.map(({ column: family, share }) => ({
			family,
			share,
			options: GOVERNMENT_TABLES.typeShares({
				family,
				leadingTechLevel,
			}).filter(
				({ column, share }) =>
					share > 0 &&
					GOVERNMENT_ELIGIBILITY.allowsSeat({
						realm,
						type: column,
						techLevel: capitalTechLevel,
						colony,
					}),
			),
		}))
		.filter(({ options }) => options.length > 0)
	const group =
		rng.weightedChoice(
			eligible.map((option) => ({ v: option, w: option.share })),
		) ??
		eligible.find(({ family }) => family === "monarchy") ??
		eligible[0]
	const drawn = rng.weightedChoice(
		group.options.map(({ column, share }) => ({ v: column, w: share })),
	)
	return drawn ?? group.options[0].column
}

function fix({
	nations,
	colonyRoot,
	techLevel,
	leadingTechLevel,
	seed,
	waterAccess,
}: FixGovernmentParams): void {
	const { seeds, size, nationColonizer, governmentType, assignment } = nations
	const types = Uint8Array.from(seeds, (capital) => governmentType[capital])
	assignTypes({
		realms: shuffledRealms({
			seeds,
			size,
			waterAccess,
			seed,
		}).filter(
			({ nation }) =>
				nationColonizer[nation] >= 0 &&
				colonyRoot[nation] < 0 &&
				GOVERNMENT_CATALOG.familyOfIndex(types[nation]) !== "colonial",
		),
		family: "colonial",
		leadingTechLevel,
		result: types,
		constraints: null,
	})
	const colonizers = new Set(nationColonizer)
	const realms = shuffledRealms({
		seeds,
		size,
		waterAccess,
		seed,
	}).sort((a, b) => techLevel[a.capital] - techLevel[b.capital])
	const local = realms.filter(
		({ nation }) =>
			nationColonizer[nation] < 0 &&
			!colonizers.has(nation) &&
			GOVERNMENT_CATALOG.familyOfIndex(types[nation]) !== "colonial",
	)
	const isTribal = (nation: number) =>
		GOVERNMENT_CATALOG.familyOfIndex(types[nation]) === "tribal"
	const low = local.filter(
		({ capital, nation }) =>
			techLevel[capital] < GOVERNMENT_ELIGIBILITY.tribalFloor &&
			!isTribal(nation),
	)
	const high = local
		.filter(
			({ capital, nation }) =>
				techLevel[capital] >= GOVERNMENT_ELIGIBILITY.tribalCeiling &&
				isTribal(nation),
		)
		.reverse()
	const middle = local.filter(
		({ capital }) =>
			techLevel[capital] >= GOVERNMENT_ELIGIBILITY.tribalFloor &&
			techLevel[capital] < GOVERNMENT_ELIGIBILITY.tribalCeiling,
	)
	const descending = middle.slice().reverse()
	for (const realm of low)
		swap({ realm, partners: high, tribalPartner: true, types, techLevel })
	for (const realm of low)
		if (!isTribal(realm.nation))
			swap({
				realm,
				partners: descending,
				tribalPartner: true,
				types,
				techLevel,
			})
	for (const realm of high)
		if (isTribal(realm.nation))
			swap({ realm, partners: middle, tribalPartner: false, types, techLevel })

	const rng = RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET })
	for (const realm of realms) {
		const { capital, nation } = realm
		if (colonyRoot[nation] >= 0) continue
		const current = GOVERNMENT_CATALOG.types[types[nation]]
		const colony = nationColonizer[nation] >= 0
		const colonizer = colonizers.has(nation)
		const capitalTechLevel = techLevel[capital]
		const outsideTribalBounds = isTribal(nation)
			? colonizer || capitalTechLevel >= GOVERNMENT_ELIGIBILITY.tribalCeiling
			: !colony &&
				!colonizer &&
				capitalTechLevel < GOVERNMENT_ELIGIBILITY.tribalFloor
		if (
			(GOVERNMENT_CATALOG.familyOfIndex(types[nation]) === "colonial") ===
				colony &&
			!outsideTribalBounds &&
			GOVERNMENT_ELIGIBILITY.allowsSeat({
				realm,
				type: current,
				techLevel: capitalTechLevel,
				colony,
			})
		)
			continue
		types[nation] = GOVERNMENT_CATALOG.indexOf(
			reroll({
				realm,
				capitalTechLevel,
				leadingTechLevel,
				colony,
				colonizer,
				rng,
			}),
		)
	}
	for (const [nation, root] of colonyRoot.entries())
		if (root >= 0) types[nation] = types[root]
	writeProvinceTypes({ assignment, nationTypes: types, governmentType })
}

function writeProvinceTypes({
	assignment,
	nationTypes,
	governmentType,
}: ProvinceGovernmentsParams): void {
	for (let province = 0; province < assignment.length; province++) {
		const nation = assignment[province]
		if (nation >= 0) governmentType[province] = nationTypes[nation]
	}
}

function frontiers({
	nations,
	provinces,
	mesh,
	isLand,
	settled,
	waterAccess,
	seed,
	leadingTechLevel,
	techLevel,
	migrationWave,
}: FrontierGovernmentParams): void {
	const { assignment, seeds, size, governmentType } = nations
	const bordered = STATELESS_FRONTIER.find({
		nationCount: seeds.length,
		assignment,
		regionProvince: provinces.regionProvince,
		regionAdjOffset: mesh.adjOffset,
		regionAdjList: mesh.adjList,
		isLand,
		settled,
		desolate: provinces.desolate,
	})
	const types = Uint8Array.from(seeds, (capital) => governmentType[capital])
	const colonizers = new Set(nations.nationColonizer)
	const selected = Array.from(seeds, (_, nation) => nation).filter(
		(nation) =>
			bordered[nation] ||
			GOVERNMENT_CATALOG.familyOfIndex(types[nation]) !== "colonial",
	)
	const selectedTypes = assign({
		seeds: selected.map((nation) => seeds[nation]),
		size: Int32Array.from(selected, (nation) => size[nation]),
		waterAccess,
		seed,
		leadingTechLevel,
		migrationWave,
		constraints: {
			techLevel,
			forcedTribal: Uint8Array.from(selected, (nation) =>
				bordered[nation] ||
				(!colonizers.has(nation) &&
					techLevel[seeds[nation]] < GOVERNMENT_ELIGIBILITY.tribalFloor)
					? 1
					: 0,
			),
			colonizers: Uint8Array.from(selected, (nation) =>
				colonizers.has(nation) ? 1 : 0,
			),
		},
	})
	for (const [index, nation] of selected.entries())
		types[nation] = selectedTypes[index]
	for (let nation = 0; nation < seeds.length; nation++)
		if (
			size[nation] > TRIBAL_FEDERATION_THRESHOLD &&
			GOVERNMENT_CATALOG.familyOfIndex(types[nation]) === "tribal"
		)
			types[nation] = GOVERNMENT_CATALOG.indexOf("tribal_federation")
	writeProvinceTypes({ assignment, nationTypes: types, governmentType })
}

export const GOVERNMENT = { assign, fix, frontiers, writeProvinceTypes }
