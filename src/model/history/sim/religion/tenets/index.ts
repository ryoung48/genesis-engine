import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import type { TenetEligibility } from "@/model/history/sim/religion/tenets/catalog/types"
import type {
	AssignTenetsParams,
	ConditionHoldsParams,
	DrawParams,
	ReligionTenets,
	SiteShare,
	SiteShareParams,
	SyncretismTargetsParams,
	TenetEligibilityResult,
	TenetLabelParams,
	TenetMembersParams,
} from "@/model/history/sim/religion/tenets/types"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { RNG } from "@/model/shared/random/rng"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"
import { LAND_SHARE } from "@/model/society/farming/land-share"

const TENETS_PER_RELIGION = 3
const TENET_CHANNEL = 7429
const RELIGION_STRIDE = 8191
const MAJORITY = 0.5
const OCEAN_ACCESS = 2
const TYPE_COUNT = 5

const entries = TENET_CATALOG.entries
const indexOfKey = new Map(entries.map((entry, index) => [entry.key, index]))
const groupOfName = new Map(
	RELIGION_DOCTRINE.groups.map((group, index) => [group.name, index]),
)
const typeWeights = Array.from({ length: TYPE_COUNT }, (_, type) =>
	WEIGHTED_SAMPLING.weights({
		counts: entries.map((entry) => entry.counts),
		type,
	}),
)
const exclusiveWith: number[][] = entries.map((): number[] => [])
for (const [a, b] of TENET_CATALOG.exclusive) {
	exclusiveWith[indexOfKey.get(a) as number].push(indexOfKey.get(b) as number)
	exclusiveWith[indexOfKey.get(b) as number].push(indexOfKey.get(a) as number)
}
const conditionsOf = entries.map((entry) =>
	TENET_CATALOG.conditions.filter((condition) => condition.key === entry.key),
)
const SYNCRETISM_KEY = entries.findIndex(
	(entry) => entry.eligibility === "syncretism",
)

function members({ religions, count }: TenetMembersParams): number[][] {
	const lists: number[][] = Array.from({ length: count }, (): number[] => [])
	for (let province = 0; province < religions.assignment.length; province++) {
		const religion = religions.assignment[province]
		if (religion >= 0) lists[religion].push(province)
	}
	return lists
}

function siteShare({ params, religion }: SiteShareParams): SiteShare {
	const { holySites, provinces } = params
	const share = { sites: 0, ocean: 0 }
	const per = HOLY_SITES.sitesPerReligion
	for (let slot = 0; slot < per; slot++) {
		const province = holySites.sites[religion * per + slot]
		if (province < 0) continue
		share.sites++
		if (provinces.waterAccess[province] === OCEAN_ACCESS) share.ocean++
	}
	return share
}

function syncretismTargets({
	params,
	members: owned,
}: SyncretismTargetsParams): Int32Array {
	const { provinces, religions, religionFamilies, population } = params
	const target = new Int32Array(owned.length).fill(-1)
	owned.forEach((list, religion) => {
		const edges = new Map<number, number>()
		for (const province of list) {
			if (!(population.population[province] > 0)) continue
			for (
				let at = provinces.adjOffset[province];
				at < provinces.adjOffset[province + 1];
				at++
			) {
				const near = provinces.adjList[at]
				const other = religions.assignment[near]
				if (other < 0 || !(population.population[near] > 0)) continue
				const family = religionFamilies[other]
				if (family === religionFamilies[religion]) continue
				edges.set(family, (edges.get(family) ?? 0) + 1)
			}
		}
		let best = -1
		for (const [family, count] of edges)
			if (
				best < 0 ||
				count > (edges.get(best) as number) ||
				(count === edges.get(best) && family < best)
			)
				best = family
		target[religion] = best
	})
	return target
}

function eligibility(params: AssignTenetsParams): TenetEligibilityResult {
	const count = params.religions.count
	const owned = members({ religions: params.religions, count })
	const target = syncretismTargets({ params, members: owned })
	const rules = owned.map((list, religion) => {
		const held = new Set<TenetEligibility>()
		const sites = siteShare({ params, religion })
		const land = LAND_SHARE.of({
			population: params.population,
			wayOfLife: params.wayOfLife,
			provinces: list,
		})
		const people = land.people * MAJORITY
		const add = (rule: TenetEligibility, holds: boolean) => {
			if (holds) held.add(rule)
		}
		add("sea_worship", sites.sites > 0 && sites.ocean >= sites.sites * MAJORITY)
		add("sacred_hunt", land.forage > people)
		add("animal_totems", land.forage + land.herd > people)
		add("syncretism", target[religion] >= 0)
		return held
	})
	return { rules, target }
}

function conditionHolds({
	condition,
	type,
	chosen,
}: ConditionHoldsParams): boolean {
	if (condition.kind === "type") return condition.types.includes(type)
	return condition.options.includes(
		chosen[groupOfName.get(condition.group) as number],
	)
}

function draw({ params, religion, rules }: DrawParams): number[] {
	const width = RELIGION_DOCTRINE.groups.length
	const type = params.religionTypes[religion]
	const chosen = RELIGION_DOCTRINE.groups.map(
		(group, index) =>
			group.options[params.doctrine.options[religion * width + index]],
	)
	const allowed = entries.flatMap((entry, index) =>
		(entry.eligibility === "always" || rules.has(entry.eligibility)) &&
		conditionsOf[index].every((condition) =>
			conditionHolds({ condition, type, chosen }),
		)
			? [index]
			: [],
	)
	const rng = RNG.createRng({
		seed: params.seed + TENET_CHANNEL + religion * RELIGION_STRIDE,
	})
	const picked: number[] = []
	for (let slot = 0; slot < TENETS_PER_RELIGION; slot++) {
		const roll = rng.random()
		const candidates = allowed.filter(
			(index) =>
				!picked.includes(index) &&
				!picked.some((other) => exclusiveWith[index].includes(other)),
		)
		picked.push(
			candidates[
				WEIGHTED_SAMPLING.pick({
					weights: candidates.map((index) => typeWeights[type][index]),
					roll,
				})
			],
		)
	}
	return picked
}

function assign(params: AssignTenetsParams): ReligionTenets {
	const count = params.religions.count
	const { rules, target } = eligibility(params)
	const tenets = new Uint8Array(count * TENETS_PER_RELIGION)
	const syncretism = new Int32Array(count).fill(-1)
	for (let religion = 0; religion < count; religion++) {
		const picked = draw({ params, religion, rules: rules[religion] })
		tenets.set(picked, religion * TENETS_PER_RELIGION)
		if (picked.includes(SYNCRETISM_KEY)) syncretism[religion] = target[religion]
	}
	return { tenets, syncretism }
}

function label({ index, family }: TenetLabelParams): string {
	const entry = entries[index]
	return entry.eligibility === "syncretism"
		? `${entry.label} (${family})`
		: entry.label
}

function description({ index, family }: TenetLabelParams): string {
	const entry = entries[index]
	return entry.eligibility === "syncretism"
		? `The faith honours the beliefs of the neighbouring ${family} as partial truths and borrows from their rites.`
		: entry.description
}

export const RELIGION_TENETS = {
	assign,
	eligibility,
	label,
	description,
	perReligion: TENETS_PER_RELIGION,
}
