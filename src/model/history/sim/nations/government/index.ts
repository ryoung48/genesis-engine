import type {
	AssignGovernmentParams,
	AssignTypesParams,
	DrawFamily,
	DrawGovernmentParams,
	DrawTable,
	DrawTableParams,
	FamilyEligibilityParams,
	FixGovernmentParams,
	GovernmentInputs,
	GovernmentRealm,
	GovernmentSwapParams,
	ProvinceGovernmentsParams,
	RerollGovernmentParams,
	SeatEligibilityParams,
	SettleGovernmentParams,
	TribalDrawParams,
	TribalWeightParams,
	TypeEligibilityParams,
} from "@/model/history/sim/nations/government/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

const TRIBAL_FLOOR = 1.33
const TRIBAL_CEILING = 4
const PREMODERN_TECH = 5
const PREMODERN_MAX_PROVINCES = 40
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

function allowsFamily({
	realm,
	family,
	techLevel,
}: FamilyEligibilityParams): boolean {
	return (
		techLevel >= PREMODERN_TECH ||
		realm.size <= PREMODERN_MAX_PROVINCES ||
		(family !== "republic" && family !== "theocracy")
	)
}

function allowsType({
	realm,
	type,
	techLevel,
}: TypeEligibilityParams): boolean {
	const entry = GOVERNMENT_CATALOG.entries[type]
	return (
		realm.size >= entry.minProvinces &&
		realm.size <= entry.maxProvinces &&
		allowsFamily({ realm, family: entry.family, techLevel })
	)
}

function allowsSeat({
	realm,
	type,
	techLevel,
	colony,
}: SeatEligibilityParams): boolean {
	return colony
		? allowsType({ realm, type, techLevel })
		: allowsCapitalType({ realm, type, techLevel })
}

function allowsCapitalType({
	realm,
	type,
	techLevel,
}: TypeEligibilityParams): boolean {
	return (
		techLevel >= Math.fround(GOVERNMENT_TABLES.minimumCapitalTechLevel[type]) &&
		allowsType({ realm, type, techLevel })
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
			if (!allowsType({ realm, type, techLevel: leadingTechLevel })) continue
			result[realm.nation] = GOVERNMENT_CATALOG.indexOf(type)
			quotas[i]--
			remaining.delete(realm)
		}
	}
	for (const realm of remaining) {
		let best = -1
		for (const [i, { column }] of shares.entries()) {
			if (!allowsType({ realm, type: column, techLevel: leadingTechLevel }))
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
	const { leadingTechLevel, migrationWave } = params
	const realms = shuffledRealms(params)
	const remaining = new Set(realms)
	const shares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: remaining.size,
	})
	const result = new Uint8Array(realms.length)
	const order: GovernmentFamily[] = [
		"tribal",
		"theocracy",
		"republic",
		"monarchy",
	]
	for (const family of order) {
		const quota = quotas[shares.findIndex(({ column }) => column === family)]
		const eligible = Array.from(remaining).filter((realm) =>
			allowsFamily({ realm, family, techLevel: leadingTechLevel }),
		)
		if (family === "republic")
			eligible.sort((a, b) => b.waterAccess - a.waterAccess)
		const group = new Set(
			family === "tribal"
				? drawTribal({
						realms: eligible,
						count: quota,
						migrationWave,
						seed: params.seed,
					})
				: family === "monarchy"
					? eligible
					: eligible.slice(0, quota),
		)
		assignTypes({
			realms: realms.filter((realm) => group.has(realm)),
			family,
			leadingTechLevel,
			result,
		})
		for (const realm of group) remaining.delete(realm)
	}
	return result
}

function drawTable({ leadingTechLevel }: DrawTableParams): DrawTable {
	const family = (column: GovernmentFamily, share: number): DrawFamily => ({
		family: column,
		share,
		options: GOVERNMENT_TABLES.typeShares({
			family: column,
			leadingTechLevel,
		}).map(({ column: type, share: typeShare }) => ({
			type,
			share: typeShare,
		})),
	})
	return {
		leadingTechLevel,
		families: GOVERNMENT_TABLES.familyShares({ leadingTechLevel }).map(
			({ column, share }) => family(column, share),
		),
		colonial: family("colonial", 1),
	}
}

function draw({ table, size, colony, rng }: DrawGovernmentParams): number {
	const realm = { nation: -1, capital: -1, size, waterAccess: 0 }
	const techLevel = table.leadingTechLevel
	const eligible = (colony ? [table.colonial] : table.families)
		.filter(({ family }) => allowsFamily({ realm, family, techLevel }))
		.map((group) => ({
			...group,
			options: group.options.filter(
				({ type, share }) =>
					share > 0 && allowsType({ realm, type, techLevel }),
			),
		}))
		.filter(({ options }) => options.length > 0)
	const group =
		rng.weightedChoice(
			eligible.map((entry) => ({ v: entry, w: entry.share })),
		) ?? eligible[0]
	if (!group) return GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const type =
		rng.weightedChoice(
			group.options.map((option) => ({ v: option.type, w: option.share })),
		) ?? group.options[0].type
	return GOVERNMENT_CATALOG.indexOf(type)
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
			allowsCapitalType({
				realm: candidate,
				type,
				techLevel: techLevel[candidate.capital],
			}) &&
			allowsCapitalType({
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
	tribalAllowed,
	rng,
}: RerollGovernmentParams): GovernmentType {
	const families = colony
		? [{ column: "colonial" as const, share: 1 }]
		: GOVERNMENT_TABLES.familyShares({
				leadingTechLevel: capitalTechLevel,
			}).filter(({ column }) =>
				column === "tribal"
					? tribalAllowed && capitalTechLevel < TRIBAL_CEILING
					: capitalTechLevel >= TRIBAL_FLOOR,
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
					allowsSeat({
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

// Runs before colonies are chosen, so that who is tribal is already final.
function settle({
	nations,
	techLevel,
	leadingTechLevel,
	seed,
	waterAccess,
}: SettleGovernmentParams): void {
	const { seeds, size, governmentType, assignment } = nations
	const types = Uint8Array.from(seeds, (capital) => governmentType[capital])
	const realms = shuffledRealms({
		seeds,
		size,
		waterAccess,
		seed,
	}).sort((a, b) => techLevel[a.capital] - techLevel[b.capital])
	const isTribal = (nation: number) =>
		GOVERNMENT_CATALOG.familyOfIndex(types[nation]) === "tribal"
	const low = realms.filter(
		({ capital, nation }) =>
			techLevel[capital] < TRIBAL_FLOOR && !isTribal(nation),
	)
	const high = realms
		.filter(
			({ capital, nation }) =>
				techLevel[capital] >= TRIBAL_CEILING && isTribal(nation),
		)
		.reverse()
	const middle = realms.filter(
		({ capital }) =>
			techLevel[capital] >= TRIBAL_FLOOR && techLevel[capital] < TRIBAL_CEILING,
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
		const capitalTechLevel = techLevel[capital]
		const outsideTribalBounds = isTribal(nation)
			? capitalTechLevel >= TRIBAL_CEILING
			: capitalTechLevel < TRIBAL_FLOOR
		if (
			!outsideTribalBounds &&
			allowsCapitalType({
				realm,
				type: GOVERNMENT_CATALOG.types[types[nation]],
				techLevel: capitalTechLevel,
			})
		)
			continue
		types[nation] = GOVERNMENT_CATALOG.indexOf(
			reroll({
				realm,
				capitalTechLevel,
				leadingTechLevel,
				colony: false,
				tribalAllowed: true,
				rng,
			}),
		)
	}
	for (const [nation, type] of types.entries())
		if (
			size[nation] > TRIBAL_FEDERATION_THRESHOLD &&
			GOVERNMENT_CATALOG.familyOfIndex(type) === "tribal"
		)
			types[nation] = GOVERNMENT_CATALOG.indexOf("tribal_federation")
	writeProvinceTypes({ assignment, nationTypes: types, governmentType })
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
	for (let nation = 0; nation < nationColonizer.length; nation++) {
		const colonizer = nationColonizer[nation]
		if (
			colonizer >= 0 &&
			(techLevel[seeds[colonizer]] <= techLevel[seeds[nation]] ||
				techLevel[seeds[colonizer]] < TRIBAL_FLOOR)
		)
			nationColonizer[nation] = -1
	}
	const colonies = shuffledRealms({ seeds, size, waterAccess, seed }).filter(
		({ nation }) => nationColonizer[nation] >= 0 && colonyRoot[nation] < 0,
	)
	assignTypes({
		realms: colonies.filter(
			({ nation }) =>
				GOVERNMENT_CATALOG.familyOfIndex(types[nation]) !== "colonial",
		),
		family: "colonial",
		leadingTechLevel,
		result: types,
	})
	const rng = RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET })
	const colonizers = new Set(nationColonizer)
	for (const realm of shuffledRealms({ seeds, size, waterAccess, seed }))
		if (
			nationColonizer[realm.nation] < 0 &&
			(!allowsCapitalType({
				realm,
				type: GOVERNMENT_CATALOG.types[types[realm.nation]],
				techLevel: techLevel[realm.capital],
			}) ||
				(GOVERNMENT_CATALOG.familyOfIndex(types[realm.nation]) === "tribal" &&
					(techLevel[realm.capital] >= TRIBAL_CEILING ||
						colonizers.has(realm.nation))) ||
				(GOVERNMENT_CATALOG.familyOfIndex(types[realm.nation]) !== "tribal" &&
					techLevel[realm.capital] < TRIBAL_FLOOR))
		)
			types[realm.nation] = GOVERNMENT_CATALOG.indexOf(
				reroll({
					realm,
					capitalTechLevel: techLevel[realm.capital],
					leadingTechLevel,
					colony: false,
					tribalAllowed: !colonizers.has(realm.nation),
					rng,
				}),
			)
	for (const realm of colonies.sort(
		(a, b) => techLevel[a.capital] - techLevel[b.capital],
	)) {
		const { capital, nation } = realm
		const capitalTechLevel = techLevel[capital]
		if (
			allowsType({
				realm,
				type: GOVERNMENT_CATALOG.types[types[nation]],
				techLevel: capitalTechLevel,
			})
		)
			continue
		types[nation] = GOVERNMENT_CATALOG.indexOf(
			reroll({
				realm,
				capitalTechLevel,
				leadingTechLevel,
				colony: true,
				tribalAllowed: true,
				rng,
			}),
		)
	}
	for (const [nation, type] of types.entries())
		if (
			size[nation] > TRIBAL_FEDERATION_THRESHOLD &&
			GOVERNMENT_CATALOG.familyOfIndex(type) === "tribal"
		)
			types[nation] = GOVERNMENT_CATALOG.indexOf("tribal_federation")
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

export const GOVERNMENT = {
	assign,
	drawTable,
	draw,
	settle,
	fix,
	writeProvinceTypes,
}
