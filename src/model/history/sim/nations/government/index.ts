import type {
	AssignEligibilityParams,
	AssignedGovernments,
	AssignGovernmentParams,
	AssignTypesParams,
	FamilyEligibilityParams,
	FindPartnerParams,
	FixGovernmentParams,
	GovernmentInputs,
	GovernmentRealm,
	GovernmentSwapParams,
	HoldsTheocracyParams,
	NationTypesParams,
	PlaceTheocraciesParams,
	ProvinceGovernmentsParams,
	RerollGovernmentParams,
	SeatEligibilityParams,
	SettleGovernmentParams,
	SovereignRealmsParams,
	TheocracyCapitalsParams,
	TheocracyPlacement,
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

function realmsOf({
	seeds,
	size,
	waterAccess,
}: Omit<GovernmentInputs, "seed">): GovernmentRealm[] {
	return Array.from(seeds, (capital, nation) => ({
		nation,
		capital,
		size: size[nation],
		waterAccess: waterAccess[capital],
	}))
}

function shuffledRealms({ seeds, size, waterAccess, seed }: GovernmentInputs) {
	return RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET }).shuffle(
		realmsOf({ seeds, size, waterAccess }),
	)
}

function assignTypes({
	realms,
	family,
	leadingTechLevel,
	result,
	allows,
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
			if (!allows({ realm, type })) continue
			result[realm.nation] = GOVERNMENT_CATALOG.indexOf(type)
			quotas[i]--
			remaining.delete(realm)
		}
	}
	for (const realm of remaining) {
		let best = -1
		for (const [i, { column }] of shares.entries()) {
			if (!allows({ realm, type: column })) continue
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

function allowsAtLeadingLevel(leadingTechLevel: number) {
	return ({ realm, type }: AssignEligibilityParams) =>
		allowsType({ realm, type, techLevel: leadingTechLevel })
}

function assign(params: AssignGovernmentParams): AssignedGovernments {
	const { leadingTechLevel, migrationWave } = params
	const realms = shuffledRealms(params)
	const remaining = new Set(realms)
	const shares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: remaining.size,
	})
	const result = new Uint8Array(realms.length)
	const pending = new Uint8Array(realms.length)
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
		const members = realms.filter((realm) => group.has(realm))
		const deferred = family === "theocracy"
		assignTypes({
			realms: members,
			family: deferred ? "monarchy" : family,
			leadingTechLevel,
			result,
			allows: allowsAtLeadingLevel(leadingTechLevel),
		})
		if (deferred) for (const { nation } of members) pending[nation] = 1
		for (const realm of group) remaining.delete(realm)
	}
	return { types: result, pending }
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
	rng,
}: RerollGovernmentParams): GovernmentType {
	const families = colony
		? [{ column: "colonial" as const, share: 1 }]
		: GOVERNMENT_TABLES.familyShares({
				leadingTechLevel: capitalTechLevel,
			}).filter(({ column }) =>
				column === "tribal"
					? capitalTechLevel < TRIBAL_CEILING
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
		allows: allowsAtLeadingLevel(leadingTechLevel),
	})
	const rng = RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET })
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
				rng,
			}),
		)
	}
	for (const [nation, root] of colonyRoot.entries())
		if (root >= 0 && nationColonizer[nation] >= 0) types[nation] = types[root]
	writeProvinceTypes({ assignment, nationTypes: types, governmentType })
}

function allowsAnchoredType({
	realm,
	type,
	techLevel,
}: TypeEligibilityParams): boolean {
	const tribal = GOVERNMENT_CATALOG.entries[type].family === "tribal"
	return (
		(techLevel < TRIBAL_FLOOR
			? tribal
			: techLevel < TRIBAL_CEILING || !tribal) &&
		allowsCapitalType({ realm, type, techLevel })
	)
}

function holdsTheocracy({
	realm,
	techLevel,
	leadingTechLevel,
}: HoldsTheocracyParams): boolean {
	return GOVERNMENT_TABLES.typeShares({
		family: "theocracy",
		leadingTechLevel,
	}).some(({ column }) =>
		allowsAnchoredType({ realm, type: column, techLevel }),
	)
}

function findPartner({
	target,
	partners,
	types,
	techLevel,
}: FindPartnerParams): GovernmentRealm | undefined {
	let best: GovernmentRealm | undefined
	for (const partner of partners) {
		if (
			partner.nation === target.nation ||
			!allowsAnchoredType({
				realm: partner,
				type: GOVERNMENT_CATALOG.types[types[target.nation]],
				techLevel: techLevel[partner.capital],
			})
		)
			continue
		if (
			!best ||
			Math.abs(partner.size - target.size) < Math.abs(best.size - target.size)
		)
			best = partner
	}
	return best
}

function sizeCap(partners: GovernmentRealm[]): number {
	return partners.reduce((cap, { size }) => Math.max(cap, size), 0)
}

function sovereignRealms({
	nations,
	waterAccess,
}: SovereignRealmsParams): GovernmentRealm[] {
	const { seeds, size, nationColonizer } = nations
	return realmsOf({ seeds, size, waterAccess }).filter(
		({ nation }) => (nationColonizer?.[nation] ?? -1) < 0,
	)
}

function pendingPartners({
	nations,
	waterAccess,
}: SovereignRealmsParams): GovernmentRealm[] {
	return sovereignRealms({ nations, waterAccess })
		.filter(({ nation }) => nations.pendingTheocracy[nation])
		.sort((a, b) => a.size - b.size || a.nation - b.nation)
}

function nationTypes({ nations }: NationTypesParams): Uint8Array {
	return Uint8Array.from(
		nations.seeds,
		(capital) => nations.governmentType[capital],
	)
}

function theocracyCapitals({
	nations,
	techLevel,
	waterAccess,
	leadingTechLevel,
}: TheocracyCapitalsParams): Set<number> {
	const types = nationTypes({ nations })
	const partners = pendingPartners({ nations, waterAccess })
	const cap = sizeCap(partners)
	return new Set(
		sovereignRealms({ nations, waterAccess })
			.filter(
				(realm) =>
					realm.size <= cap &&
					holdsTheocracy({
						realm,
						techLevel: techLevel[realm.capital],
						leadingTechLevel,
					}) &&
					(nations.pendingTheocracy[realm.nation] ||
						findPartner({ target: realm, partners, types, techLevel })),
			)
			.map(({ capital }) => capital),
	)
}

function placeTheocracies({
	nations,
	techLevel,
	waterAccess,
	leadingTechLevel,
	seatProvinces,
}: PlaceTheocraciesParams): TheocracyPlacement {
	const { assignment, governmentType, pendingTheocracy: pending } = nations
	const types = nationTypes({ nations })
	const byCapital = new Map(
		sovereignRealms({ nations, waterAccess }).map((realm) => [
			realm.capital,
			realm,
		]),
	)
	for (let nation = 0; nation < pending.length; nation++)
		if ((nations.nationColonizer?.[nation] ?? -1) >= 0) pending[nation] = 0
	const targets = Array.from(new Set(seatProvinces)).flatMap(
		(seat): GovernmentRealm[] => {
			const realm = byCapital.get(seat)
			return realm ? [realm] : []
		},
	)
	const cap = sizeCap(pendingPartners({ nations, waterAccess }))
	const holds = (realm: GovernmentRealm) =>
		realm.size <= cap &&
		holdsTheocracy({
			realm,
			techLevel: techLevel[realm.capital],
			leadingTechLevel,
		})
	const direct = new Set(
		targets
			.filter((realm) => pending[realm.nation] && holds(realm))
			.map(({ nation }) => nation),
	)
	const partners = pendingPartners({ nations, waterAccess }).filter(
		({ nation }) => !direct.has(nation),
	)
	const partnerOf = new Map<number, number>()
	const skipped: number[] = []
	for (const target of targets) {
		if (direct.has(target.nation)) continue
		const partner = holds(target)
			? findPartner({ target, partners, types, techLevel })
			: undefined
		if (!partner) {
			skipped.push(target.nation)
			continue
		}
		partnerOf.set(target.nation, partner.nation)
		partners.splice(partners.indexOf(partner), 1)
	}
	const matched = targets.filter(
		({ nation }) => direct.has(nation) || partnerOf.has(nation),
	)
	const previous = Uint8Array.from(matched, ({ nation }) => types[nation])
	assignTypes({
		realms: matched,
		family: "theocracy",
		leadingTechLevel,
		result: types,
		allows: ({ realm, type }) =>
			allowsAnchoredType({ realm, type, techLevel: techLevel[realm.capital] }),
	})
	matched.forEach(({ nation }, index) => {
		pending[nation] = 0
		const partner = partnerOf.get(nation)
		if (partner === undefined) return
		types[partner] = previous[index]
		pending[partner] = 0
	})
	writeProvinceTypes({ assignment, nationTypes: types, governmentType })
	return {
		matched: Int32Array.from(matched, ({ nation }) => nation),
		skipped: Int32Array.from(skipped),
		unmatched: Int32Array.from(
			pendingPartners({ nations, waterAccess }),
			({ nation }) => nation,
		),
	}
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
	settle,
	fix,
	placeTheocracies,
	theocracyCapitals,
	writeProvinceTypes,
	tribalFloor: TRIBAL_FLOOR,
}
