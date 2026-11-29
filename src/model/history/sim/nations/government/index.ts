import type {
	AssignAxesParams,
	AssignGovernmentParams,
	EligibilityParams,
	FixGovernmentParams,
	GovernmentInputs,
	GovernmentRealm,
	GovernmentSwapParams,
	ProvinceGovernmentsParams,
	RerollGovernmentParams,
	TribalDrawParams,
	TribalWeightParams,
	WeightedChoiceParams,
} from "@/model/history/sim/nations/government/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"
import { GOVERNMENT_AXES } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type {
	GovernmentAuthority,
	GovernmentForm,
} from "@/model/society/government/types"

const TRIBAL_FLOOR = Math.fround(1.33)
const TRIBAL_CEILING = 4
const PREMODERN_TECH = 5
const PREMODERN_MAX_PROVINCES = 40
const GOVERNMENT_SEED_OFFSET = 7919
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

function allows({
	size,
	form,
	authority,
	techLevel,
}: EligibilityParams): boolean {
	if (size < 2 && authority === "confederate") return false
	if (techLevel >= PREMODERN_TECH || size <= PREMODERN_MAX_PROVINCES)
		return true
	return (
		form !== "theocracy" &&
		(form !== "republic" ||
			(authority !== "assembly" && authority !== "oligarchic"))
	)
}

function shuffledRealms({ seeds, size, seed }: GovernmentInputs) {
	return RNG.createRng({ seed: seed + GOVERNMENT_SEED_OFFSET }).shuffle(
		Array.from(seeds, (capital, nation) => ({
			nation,
			capital,
			size: size[nation],
		})),
	)
}

function assignAxes({
	realms,
	form,
	leadingTechLevel,
	result,
}: AssignAxesParams): void {
	const shares = GOVERNMENT_TABLES.authorityShares({ form, leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: realms.length,
	})
	const groups = new Map<GovernmentAuthority, typeof realms>()
	for (const realm of realms) {
		let best = -1
		for (const [i, { column: authority }] of shares.entries()) {
			if (
				!allows({
					size: realm.size,
					form,
					authority,
					techLevel: leadingTechLevel,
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
		const authority = shares[best].column
		const group = groups.get(authority) ?? []
		group.push(realm)
		groups.set(authority, group)
		quotas[best] = Math.max(0, quotas[best] - 1)
	}
	for (const [authority, group] of groups) {
		const shares = GOVERNMENT_TABLES.successionShares({
			form,
			authority,
			leadingTechLevel,
		})
		const quotas = MATH.apportion({
			shares: shares.map(({ share }) => share),
			total: group.length,
		})
		let cursor = 0
		for (const [i, { column: succession }] of shares.entries()) {
			const code = GOVERNMENT_AXES.encode({ form, authority, succession })
			for (let j = 0; j < quotas[i]; j++) result[group[cursor++].nation] = code
		}
	}
}

function assign(params: AssignGovernmentParams): Uint8Array {
	const { leadingTechLevel, migrationWave, waterAccess } = params
	const realms = shuffledRealms(params)
	const remaining = new Set(realms)
	const shares = GOVERNMENT_TABLES.formShares({ leadingTechLevel })
	const quotas = MATH.apportion({
		shares: shares.map(({ share }) => share),
		total: remaining.size,
	})
	const result = new Uint8Array(realms.length)
	const order: GovernmentForm[] = [
		"tribal",
		"theocracy",
		"republic",
		"monarchy",
	]
	for (const form of order) {
		const quota = quotas[shares.findIndex(({ column }) => column === form)]
		const eligible = Array.from(remaining).filter(
			(realm) =>
				form !== "theocracy" ||
				allows({
					size: realm.size,
					form,
					authority: "autocratic",
					techLevel: leadingTechLevel,
				}),
		)
		if (form === "republic")
			eligible.sort((a, b) => waterAccess[b.capital] - waterAccess[a.capital])
		const group = new Set(
			form === "tribal"
				? drawTribal({
						realms: eligible,
						count: quota,
						migrationWave,
						seed: params.seed,
					})
				: form === "monarchy"
					? eligible
					: eligible.slice(0, quota),
		)
		assignAxes({
			realms: realms.filter((realm) => group.has(realm)),
			form,
			leadingTechLevel,
			result,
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
}: GovernmentSwapParams): void {
	const current = GOVERNMENT_AXES.decode(types[realm.nation])
	if (!current) return
	const partner = partners.find((candidate) => {
		const other = GOVERNMENT_AXES.decode(types[candidate.nation])
		return (
			other &&
			(other.form === "tribal") === tribalPartner &&
			allows({
				...current,
				size: candidate.size,
				techLevel: techLevel[candidate.capital],
			}) &&
			allows({
				...other,
				size: realm.size,
				techLevel: techLevel[realm.capital],
			})
		)
	})
	if (!partner) return
	;[types[realm.nation], types[partner.nation]] = [
		types[partner.nation],
		types[realm.nation],
	]
}

function choose<Value>({
	values,
	leading,
	local,
	rng,
}: WeightedChoiceParams<Value>): Value {
	return (
		rng.weightedChoice(values.map((v, i) => ({ v, w: leading[i] }))) ??
		rng.weightedChoice(values.map((v, i) => ({ v, w: local[i] }))) ??
		values[0]
	)
}

function reroll({
	realm,
	current,
	capitalTechLevel,
	leadingTechLevel,
	colony,
	colonizer,
	rng,
}: RerollGovernmentParams): number {
	const forms: GovernmentForm[] = colony
		? ["colonial"]
		: GOVERNMENT_AXES.forms.filter((form) =>
				form === "tribal"
					? !colonizer && capitalTechLevel < TRIBAL_CEILING
					: form !== "colonial" &&
						(colonizer || capitalTechLevel >= TRIBAL_FLOOR),
			)
	const options = forms
		.map((form) => ({
			form,
			authorities: GOVERNMENT_TABLES.authorityShares({
				form,
				leadingTechLevel,
			}).filter(({ column }) =>
				allows({
					size: realm.size,
					form,
					authority: column,
					techLevel: capitalTechLevel,
				}),
			),
		}))
		.filter(({ authorities }) => authorities.length > 0)
	const leadingForms = GOVERNMENT_TABLES.formShares({ leadingTechLevel })
	const localForms = GOVERNMENT_TABLES.formShares({
		leadingTechLevel: capitalTechLevel,
	})
	const { form, authorities } =
		options.find(({ form }) => form === current.form) ??
		choose({
			values: options,
			leading: options.map(
				({ form }) =>
					leadingForms.find(({ column }) => column === form)?.share ?? 0,
			),
			local: options.map(
				({ form }) =>
					localForms.find(({ column }) => column === form)?.share ?? 0,
			),
			rng,
		})
	const localAuthorities = GOVERNMENT_TABLES.authorityShares({
		form,
		leadingTechLevel: capitalTechLevel,
	})
	const authority = choose({
		values: authorities.map(({ column }) => column),
		leading: authorities.map(({ share }) => share),
		local: authorities.map(
			({ column }) =>
				localAuthorities.find((local) => local.column === column)?.share ?? 0,
		),
		rng,
	})
	const successions = GOVERNMENT_TABLES.successionShares({
		form,
		authority,
		leadingTechLevel,
	})
	const succession = choose({
		values: successions.map(({ column }) => column),
		leading: successions.map(({ share }) => share),
		local: GOVERNMENT_TABLES.successionShares({
			form,
			authority,
			leadingTechLevel: capitalTechLevel,
		}).map(({ share }) => share),
		rng,
	})
	return GOVERNMENT_AXES.encode({ form, authority, succession })
}

function fix({
	nations,
	techLevel,
	leadingTechLevel,
	seed,
}: FixGovernmentParams): void {
	const { seeds, size, nationColonizer, governmentType, assignment } = nations
	const types = Uint8Array.from(seeds, (capital) => governmentType[capital])
	assignAxes({
		realms: shuffledRealms({ seeds, size, seed }).filter(
			({ nation }) =>
				nationColonizer[nation] >= 0 &&
				GOVERNMENT_AXES.form(types[nation]) !== "colonial",
		),
		form: "colonial",
		leadingTechLevel,
		result: types,
	})
	const colonizers = new Set(nationColonizer)
	const realms = shuffledRealms({ seeds, size, seed }).sort(
		(a, b) => techLevel[a.capital] - techLevel[b.capital],
	)
	const local = realms.filter(
		({ nation }) =>
			nationColonizer[nation] < 0 &&
			!colonizers.has(nation) &&
			GOVERNMENT_AXES.form(types[nation]) !== "colonial",
	)
	const isTribal = (nation: number) =>
		GOVERNMENT_AXES.form(types[nation]) === "tribal"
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
		const current = GOVERNMENT_AXES.decode(types[nation])
		if (!current)
			throw new RangeError(`Invalid government at province ${capital}`)
		const colony = nationColonizer[nation] >= 0
		const colonizer = colonizers.has(nation)
		const capitalTechLevel = techLevel[capital]
		const outsideTribalBounds =
			current.form === "tribal"
				? colonizer || capitalTechLevel >= TRIBAL_CEILING
				: !colony && !colonizer && capitalTechLevel < TRIBAL_FLOOR
		if (
			(current.form === "colonial") === colony &&
			!outsideTribalBounds &&
			allows({ ...current, size: realm.size, techLevel: capitalTechLevel })
		)
			continue
		types[nation] = reroll({
			realm,
			current,
			capitalTechLevel,
			leadingTechLevel,
			colony,
			colonizer,
			rng,
		})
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
