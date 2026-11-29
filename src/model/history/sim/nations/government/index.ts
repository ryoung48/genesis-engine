import type {
	AssignGovernmentParams,
	AssignTypesParams,
	FamilyEligibilityParams,
	FixGovernmentParams,
	GovernmentInputs,
	GovernmentSwapParams,
	ProvinceGovernmentsParams,
	RerollGovernmentParams,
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
const GOVERNMENT_SEED_OFFSET = 7919
const QUOTA_PRIORITY: GovernmentType[] = [
	"pirate_republic",
	"monastic_state",
	"peasant_republic",
	"democratic_city_state",
	"settler_colony",
]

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
		realm.waterAccess >= entry.minWaterAccess &&
		realm.habitability >= entry.minHabitability &&
		allowsFamily({ realm, family: entry.family, techLevel })
	)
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

function shuffledRealms({
	seeds,
	size,
	habitability,
	waterAccess,
	seed,
}: GovernmentInputs) {
	return RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET }).shuffle(
		Array.from(seeds, (capital, nation) => ({
			nation,
			capital,
			size: size[nation],
			waterAccess: waterAccess[capital],
			habitability: habitability[capital],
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
			if (type === "settler_colony" && realm.habitability < 0.5) continue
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
	const { leadingTechLevel, migrationWave, nationColonizer } = params
	const realms = shuffledRealms(params)
	const colonies = realms.filter(({ nation }) => nationColonizer[nation] >= 0)
	const colonizers = new Set(
		colonies.map(({ nation }) => nationColonizer[nation]),
	)
	const remaining = new Set(
		realms.filter(({ nation }) => nationColonizer[nation] < 0),
	)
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
		const eligible = Array.from(remaining).filter(
			(realm) =>
				(family !== "tribal" || !colonizers.has(realm.nation)) &&
				allowsFamily({ realm, family, techLevel: leadingTechLevel }),
		)
		if (family === "tribal" && migrationWave)
			eligible.sort(
				(a, b) => migrationWave[b.capital] - migrationWave[a.capital],
			)
		if (family === "republic")
			eligible.sort((a, b) => b.waterAccess - a.waterAccess)
		const group = new Set(
			family === "monarchy" ? eligible : eligible.slice(0, quota),
		)
		assignTypes({
			realms: realms.filter((realm) => group.has(realm)),
			family,
			leadingTechLevel,
			result,
		})
		for (const realm of group) remaining.delete(realm)
	}
	assignTypes({
		realms: colonies,
		family: "colonial",
		leadingTechLevel,
		result,
	})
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
	current,
	capitalTechLevel,
	leadingTechLevel,
	colony,
	colonizer,
	rng,
}: RerollGovernmentParams): GovernmentType {
	const currentFamily = GOVERNMENT_CATALOG.entries[current].family
	const families = colony
		? [{ column: "colonial" as const, share: 1 }]
		: GOVERNMENT_TABLES.familyShares({ leadingTechLevel }).filter(
				({ column }) =>
					column === "tribal"
						? !colonizer && capitalTechLevel < TRIBAL_CEILING
						: colonizer || capitalTechLevel >= TRIBAL_FLOOR,
			)
	const eligible = families
		.map(({ column: family, share }) => ({
			family,
			share,
			options: GOVERNMENT_TABLES.typeShares({
				family,
				leadingTechLevel,
			}).filter(({ column }) =>
				allowsCapitalType({ realm, type: column, techLevel: capitalTechLevel }),
			),
		}))
		.filter(({ options }) => options.length > 0)
	const group =
		eligible.find(({ family }) => family === currentFamily) ??
		rng.weightedChoice(
			eligible.map((option) => ({ v: option, w: option.share })),
		) ??
		eligible.find(({ family }) => family === "monarchy") ??
		eligible[0]
	const drawn = rng.weightedChoice(
		group.options.map(({ column, share }) => ({ v: column, w: share })),
	)
	if (drawn) return drawn

	const localShares = new Map(
		GOVERNMENT_TABLES.typeShares({
			family: group.family,
			leadingTechLevel: capitalTechLevel,
		}).map(({ column, share }) => [column, share]),
	)
	return (
		rng.weightedChoice(
			group.options.map(({ column }) => ({
				v: column,
				w: localShares.get(column) ?? 0,
			})),
		) ?? group.options[0].column
	)
}

function fix({
	nations,
	techLevel,
	leadingTechLevel,
	seed,
	habitability,
	waterAccess,
}: FixGovernmentParams): void {
	const { seeds, size, nationColonizer, governmentType, assignment } = nations
	const types = Uint8Array.from(seeds, (capital) => governmentType[capital])
	const colonizers = new Set(nationColonizer)
	const realms = shuffledRealms({
		seeds,
		size,
		habitability,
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
			techLevel[capital] < TRIBAL_FLOOR && !isTribal(nation),
	)
	const high = local
		.filter(
			({ capital, nation }) =>
				techLevel[capital] >= TRIBAL_CEILING && isTribal(nation),
		)
		.reverse()
	const middle = local.filter(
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
		const current = GOVERNMENT_CATALOG.types[types[nation]]
		const colony = nationColonizer[nation] >= 0
		const colonizer = colonizers.has(nation)
		const capitalTechLevel = techLevel[capital]
		const outsideTribalBounds = isTribal(nation)
			? colonizer || capitalTechLevel >= TRIBAL_CEILING
			: !colony && !colonizer && capitalTechLevel < TRIBAL_FLOOR
		if (
			(GOVERNMENT_CATALOG.familyOfIndex(types[nation]) === "colonial") ===
				colony &&
			!outsideTribalBounds &&
			allowsCapitalType({ realm, type: current, techLevel: capitalTechLevel })
		)
			continue
		types[nation] = GOVERNMENT_CATALOG.indexOf(
			reroll({
				realm,
				current,
				capitalTechLevel,
				leadingTechLevel,
				colony,
				colonizer,
				rng,
			}),
		)
	}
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

export const GOVERNMENT = { assign, fix, writeProvinceTypes }
