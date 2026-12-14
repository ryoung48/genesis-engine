import { KOPPEN } from "@/model/climate/classification/koppen"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import type { TraditionTerm } from "@/model/history/sim/culture/traditions/catalog/types"
import type {
	AssignTraditionsParams,
	CultureMembersParams,
	CultureTermsParams,
	CultureTraditions,
	DrawnTraditions,
	DrawTraditionsParams,
	ProvinceLand,
	ProvinceLandParams,
} from "@/model/history/sim/culture/traditions/types"
import { TERRAIN } from "@/model/history/sim/engine/terrain"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { RNG } from "@/model/shared/random/rng"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"
import { LAND_SHARE } from "@/model/society/farming/land-share"

const SLOTS = 5
const CHANNEL = 4113
const CULTURE_STRIDE = 8191
const MAJORITY = 0.5
const PASTORAL = 0.4
const MIXED_FAITH = 0.2
const OCEAN_ACCESS = 2
const NONE = 255
const COLD_CLIMATES = new Set(["D", "E"])

const { ethoses, entries, exclusivePairs, countWeights } = TRADITION_CATALOG
const ethosWeights = ethoses.map(({ count }) => count)
const counts = entries.map((entry) => entry.counts)
const weightsByEthos = Array.from(ethoses.keys(), (ethos) =>
	WEIGHTED_SAMPLING.weights({ counts, type: ethos }),
)
const indexOfKey = new Map(entries.map((entry, index) => [entry.key, index]))
const exclusiveWith = entries.map(() => new Set<number>())
for (const [a, b] of exclusivePairs) {
	const left = indexOfKey.get(a) as number
	const right = indexOfKey.get(b) as number
	exclusiveWith[left].add(right)
	exclusiveWith[right].add(left)
}
const excludedEthosIndex = entries.map(
	(entry) =>
		new Set(
			entry.excludedEthos.map((key) =>
				ethoses.findIndex((ethos) => ethos.key === key),
			),
		),
)

function cultureMembers({
	cultures,
	population,
	count,
}: CultureMembersParams): number[][] {
	const members = Array.from({ length: count }, (): number[] => [])
	cultures.assignment.forEach((culture, province) => {
		if (culture >= 0 && population.population[province] > 0)
			members[culture].push(province)
	})
	return members
}

function provinceLand({ params }: ProvinceLandParams): ProvinceLand {
	const { provinces, topography, vegetation, koppenClimate } = params
	const codes = TERRAIN.provinceTerrain({
		topography,
		vegetation,
		seeds: provinces.seeds,
	})
	const labels = Array.from(provinces.seeds.keys(), (province) =>
		TERRAIN.labels({
			topography: codes.topography[province],
			vegetation: codes.vegetation[province],
		}),
	)
	return {
		topography: labels.map((label) => label.topography),
		vegetation: labels.map((label) => label.vegetation),
		cold: Uint8Array.from(provinces.seeds.keys(), (province) => {
			const cell = provinces.seeds[province]
			if (!koppenClimate || cell < 0) return 0
			const code = KOPPEN.koppenLabels[koppenClimate[cell]] ?? ""
			return Number(COLD_CLIMATES.has(code.charAt(0)))
		}),
	}
}

function cultureTerms({
	params,
	land,
	members,
}: CultureTermsParams): Set<TraditionTerm> {
	const terms = new Set<TraditionTerm>()
	if (members.length === 0) return terms
	const { population, wayOfLife, provinces, religions } = params
	const any = (test: (province: number) => boolean) => members.some(test)
	const add = (term: TraditionTerm, holds: boolean) => {
		if (holds) terms.add(term)
	}
	const topography = (label: string) =>
		any((province) => land.topography[province] === label)
	const vegetation = (...labels: string[]) =>
		any((province) => labels.includes(land.vegetation[province]))
	add("hills", topography("hill"))
	add("mountains", topography("mountains"))
	add("plateau", topography("plateau"))
	add("wetland", topography("marsh"))
	add("forest", vegetation("forest"))
	add("jungle", vegetation("jungle"))
	add("forest_or_jungle", vegetation("forest", "jungle"))
	add("dryland", vegetation("desert", "sparse"))
	add("desert", vegetation("desert"))
	add(
		"farmland",
		any((province) => wayOfLife.farm[province] >= MAJORITY),
	)
	add(
		"cold",
		any((province) => land.cold[province] === 1),
	)
	const coastal = members.filter(
		(province) => provinces.waterAccess[province] === OCEAN_ACCESS,
	).length
	add("coast", coastal > 0)
	add("coast_majority", coastal >= members.length * MAJORITY)
	const share = LAND_SHARE.of({ population, wayOfLife, provinces: members })
	add("pastoral", share.herd >= share.people * PASTORAL)
	add("settled", share.forage + share.herd < share.people * MAJORITY)
	add("food_producing", share.forage < share.people * MAJORITY)
	const tech = members.reduce(
		(sum, province) =>
			sum + population.population[province] * population.techLevel[province],
		0,
	)
	add("tribal", tech < share.people * GOVERNMENT.tribalFloor)
	const faiths = new Map<number, number>()
	for (const province of members) {
		const religion = religions.assignment[province]
		if (religion < 0) continue
		faiths.set(
			religion,
			(faiths.get(religion) ?? 0) + population.population[province],
		)
	}
	const ranked = [...faiths].sort((a, b) => b[1] - a[1])
	add("mixed_faith", (ranked[1]?.[1] ?? 0) >= share.people * MIXED_FAITH)
	add(
		"vows",
		ranked.length > 0 &&
			RELIGION_DOCTRINE.takesVows({
				doctrine: params.doctrine,
				religion: ranked[0][0],
			}),
	)
	return terms
}

function qualifyingScale(terms: readonly Set<TraditionTerm>[]): number[] {
	const active = terms.filter((held) => held.size > 0)
	return entries.map((entry) => {
		const qualifying = active.filter((held) =>
			entry.terms.every((term) => held.has(term)),
		).length
		return qualifying > 0 ? active.length / qualifying : 0
	})
}

function draw({
	seed,
	culture,
	terms,
	scale,
}: DrawTraditionsParams): DrawnTraditions {
	const rng = RNG.createRng({
		seed: seed + CHANNEL + culture * CULTURE_STRIDE,
	})
	const ethos = WEIGHTED_SAMPLING.pick({
		weights: ethosWeights,
		roll: rng.random(),
	})
	const count = WEIGHTED_SAMPLING.pick({
		weights: countWeights,
		roll: rng.random(),
	})
	const allowed = entries.flatMap((entry, index) =>
		entry.terms.every((term) => terms.has(term)) &&
		!excludedEthosIndex[index].has(ethos)
			? [index]
			: [],
	)
	const traditions: number[] = []
	for (let slot = 0; slot < SLOTS; slot++) {
		const roll = rng.random()
		if (slot >= count) continue
		const candidates = allowed.filter(
			(index) =>
				!traditions.includes(index) &&
				!traditions.some((other) => exclusiveWith[index].has(other)),
		)
		if (candidates.length === 0) continue
		traditions.push(
			candidates[
				WEIGHTED_SAMPLING.pick({
					weights: candidates.map(
						(index) => weightsByEthos[ethos][index] * scale[index],
					),
					roll,
				})
			],
		)
	}
	return { ethos, traditions }
}

function termSets(params: AssignTraditionsParams): Set<TraditionTerm>[] {
	const members = cultureMembers({
		cultures: params.cultures,
		population: params.population,
		count: params.cultures.count,
	})
	const land = provinceLand({ params })
	return members.map((owned) => cultureTerms({ params, land, members: owned }))
}

function assign(params: AssignTraditionsParams): CultureTraditions {
	const count = params.cultures.count
	const members = cultureMembers({
		cultures: params.cultures,
		population: params.population,
		count,
	})
	const terms = termSets(params)
	const scale = qualifyingScale(terms)
	const ethos = new Uint8Array(count).fill(NONE)
	const traditions = new Uint8Array(count * SLOTS).fill(NONE)
	members.forEach((owned, culture) => {
		if (owned.length === 0) return
		const drawn = draw({
			seed: params.seed,
			culture,
			terms: terms[culture],
			scale,
		})
		ethos[culture] = drawn.ethos
		drawn.traditions.forEach((index, slot) => {
			traditions[culture * SLOTS + slot] = index
		})
	})
	return { ethos, traditions }
}

export const CULTURE_TRADITIONS = {
	assign,
	slots: SLOTS,
	none: NONE,
	terms: termSets,
	scale: qualifyingScale,
	draw,
}
