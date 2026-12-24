import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import type { WeightedPartitionParams } from "@/model/history/sim/graph-partition/types"
import { computePartitionBorderBlend } from "@/model/history/sim/partition-blend"
import { RELIGION } from "@/model/history/sim/religion"
import type {
	AssignLineagesParams,
	BuildFolkParams,
	BuildPartitionParams,
	CandidateSource,
	ConvertedForagersParams,
	FindCandidatesParams,
	FolkReligion,
	FoundingCandidate,
	GroupFolkParams,
	LabelComponentsParams,
	Lineages,
	MergeSmallFolkParams,
	NearestFolkParams,
	NearSource,
	PlaceReligionsParams,
	ProvinceTechLevelParams,
	ReachableCostsParams,
	ReligionPlacement,
	RetainedCandidate,
	SelectSourcesParams,
	SettleReligionsParams,
	SourceSelection,
	SteeredUnit,
	SteerTypesParams,
	ThinCandidatesParams,
} from "@/model/history/sim/religion/placement/types"
import { TRAVEL_COST } from "@/model/history/sim/travel-cost"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { PriorityHeap } from "@/model/shared/min-heap"
import { HASH } from "@/model/shared/random/hash"
import { IDENTITY_SEEDS } from "@/model/shared/random/identity-seeds"
import { RNG } from "@/model/shared/random/rng"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"
import { SPACING } from "@/model/shared/spacing"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { ROUTE_MEMBERSHIP } from "@/model/society/infrastructure/trade/routing/membership"
import { ROUTE_TUNING } from "@/model/society/infrastructure/trade/routing/route-tuning"
import { MIGRATION } from "@/model/society/migration"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"
import type { GenesisPartition } from "@/model/society/types"

const FOUNDING_CHANNEL = 4108
const FOLK_CHANNEL = 4110
const FOLK_FAMILY_CHANNEL = 4109
const FOLK_RELIGIONS_PER_FAMILY = 3
const ABSORB_REACH_SHARE = 0.5
const FOLK_MIN_PROVINCES = 4
const IDENTITY_CHANNEL = 4108
const BLEND_CHANNEL = 4111
const CONVERSION_CHANNEL = 4114
// Share of forager peoples converted, by leading tech level (1500, 1900, 2010).
const CONVERSION = { domain: [4.1, 6.1, 7.64], range: [0, 0.24, 0.87] }
const NAME_SEED_OFFSET = 3109
const FALLBACK_TECH_LEVEL = 0.5
const MAJOR_TIER = 0
const FORAGER_CLASS = 0
const FARMER_CLASS = 1
const HERDER_CLASS = 2
const CLASS_COUNT = 3

const ANIMISTIC = RELIGION.religionTypeNames.indexOf("Animistic")
function localTechLevel({
	techLevel,
	province,
}: ProvinceTechLevelParams): number {
	const level = techLevel[province]
	return Number.isFinite(level) ? level : FALLBACK_TECH_LEVEL
}

function citySpacingKm({
	techLevel,
	province,
}: ProvinceTechLevelParams): number {
	return ROUTE_MEMBERSHIP.spacingKm({
		tier: MAJOR_TIER,
		techLevel: localTechLevel({ techLevel, province }),
	})
}

function labelComponents({
	provinces,
	key,
}: LabelComponentsParams): Int32Array {
	const { adjOffset, adjList } = provinces
	const component = new Int32Array(provinces.count).fill(-1)
	const stack: number[] = []
	let count = 0
	for (let start = 0; start < provinces.count; start++) {
		if (key[start] < 0 || component[start] >= 0) continue
		component[start] = count
		stack.push(start)
		while (stack.length > 0) {
			const node = stack.pop() as number
			for (let j = adjOffset[node]; j < adjOffset[node + 1]; j++) {
				const next = adjList[j]
				if (key[next] !== key[start] || component[next] >= 0) continue
				component[next] = count
				stack.push(next)
			}
		}
		count++
	}
	return component
}

function findCandidates({
	inhabited,
	foraging,
	population,
	urbanPopulation,
	leaderLevel,
}: FindCandidatesParams): CandidateSource[] {
	const { cityMin } = SETTLEMENT_TUNING.at({ leaderLevel })
	const cradles = new Set(
		MIGRATION.activeCradles({
			cradles: population.cradles ?? [],
			year: population.startYear,
		}),
	)
	const found: CandidateSource[] = []
	for (let province = 0; province < inhabited.length; province++) {
		if (!inhabited[province] || foraging[province]) continue
		const cradle = cradles.has(province)
		if (cradle || urbanPopulation[province] >= cityMin)
			found.push({
				province,
				urbanPopulation: urbanPopulation[province],
				cradle,
			})
	}
	return found
}

function thinCandidates({
	candidates,
	component,
	techLevel,
	provinces,
	r_xyz,
	planetRadiusKm,
}: ThinCandidatesParams): RetainedCandidate[] {
	const byComponent = new Map<number, CandidateSource[]>()
	for (const candidate of candidates) {
		const key = component[candidate.province]
		const group = byComponent.get(key)
		if (group) group.push(candidate)
		else byComponent.set(key, [candidate])
	}
	const position = (province: number) =>
		VEC3.at({ xyz: r_xyz, cell: provinces.seeds[province] })
	const result: RetainedCandidate[] = []
	for (const group of byComponent.values()) {
		group.sort(
			(a, b) =>
				Number(b.cradle) - Number(a.cradle) ||
				b.urbanPopulation - a.urbanPopulation ||
				a.province - b.province,
		)
		const retained = SPACING.greedy({
			ordered: group,
			existing: [],
			position: (candidate) => position(candidate.province),
			spacingKm: (candidate) =>
				citySpacingKm({ techLevel, province: candidate.province }),
			forced: (candidate) => candidate.cradle,
			radiusKm: planetRadiusKm,
		})
		group.forEach((candidate, index) => {
			result.push({ ...candidate, retained: retained[index] })
		})
	}
	return result.sort((a, b) => a.province - b.province)
}

function mergeSmallFolk({
	provinces,
	inhabited,
	key,
	component,
}: MergeSmallFolkParams): Int32Array {
	let count = 0
	for (const c of component) count = Math.max(count, c + 1)
	const size = new Int32Array(count)
	const livelihood = new Int32Array(count)
	const borders: Map<number, number>[] = Array.from(
		{ length: count },
		() => new Map(),
	)
	for (let province = 0; province < provinces.count; province++) {
		const own = component[province]
		if (own < 0) continue
		size[own]++
		livelihood[own] = key[province] % CLASS_COUNT
		for (
			let j = provinces.adjOffset[province];
			j < provinces.adjOffset[province + 1];
			j++
		) {
			const other = component[provinces.adjList[j]]
			if (other < 0 || other === own) continue
			borders[own].set(other, (borders[own].get(other) ?? 0) + 1)
		}
	}
	const parent = Int32Array.from({ length: count }, (_, c) => c)
	const find = (c: number): number => {
		let root = c
		while (parent[root] !== root) root = parent[root]
		return root
	}
	const order = Array.from({ length: count }, (_, c) => c).sort(
		(a, b) => size[a] - size[b] || a - b,
	)
	for (const c of order) {
		if (parent[c] !== c || size[c] >= FOLK_MIN_PROVINCES) continue
		const shared = new Map<number, number>()
		for (const [other, edges] of borders[c]) {
			const root = find(other)
			if (root === c || livelihood[root] !== livelihood[c]) continue
			shared.set(root, (shared.get(root) ?? 0) + edges)
		}
		let target = -1
		for (const [root, edges] of shared) {
			const best = target < 0 ? -1 : (shared.get(target) as number)
			if (
				edges > best ||
				(edges === best &&
					(size[root] > size[target] ||
						(size[root] === size[target] && root < target)))
			)
				target = root
		}
		if (target < 0) continue
		parent[c] = target
		size[target] += size[c]
		for (const [other, edges] of borders[c])
			borders[target].set(other, (borders[target].get(other) ?? 0) + edges)
	}
	const members: number[][] = Array.from({ length: count }, (): number[] => [])
	for (let province = 0; province < provinces.count; province++)
		if (component[province] >= 0) members[component[province]].push(province)
	for (const c of order) {
		if (parent[c] !== c || size[c] >= FOLK_MIN_PROVINCES) continue
		const target = nearestFolk({
			provinces,
			inhabited,
			start: members[c],
			accept: (province) => {
				const other = component[province]
				if (other < 0) return false
				const root = find(other)
				return (
					root !== c &&
					livelihood[root] === livelihood[c] &&
					size[root] >= FOLK_MIN_PROVINCES
				)
			},
		})
		if (target < 0) continue
		const root = find(component[target])
		parent[c] = root
		size[root] += size[c]
	}
	const label = new Int32Array(count).fill(-1)
	let next = 0
	return Int32Array.from(component, (c) => {
		if (c < 0) return -1
		const root = find(c)
		if (label[root] < 0) label[root] = next++
		return label[root]
	})
}

function nearestFolk({
	provinces,
	inhabited,
	start,
	accept,
}: NearestFolkParams): number {
	const seen = new Set(start)
	let frontier = start
	while (frontier.length > 0) {
		const next: number[] = []
		for (const province of frontier)
			for (
				let j = provinces.adjOffset[province];
				j < provinces.adjOffset[province + 1];
				j++
			) {
				const neighbor = provinces.adjList[j]
				if (seen.has(neighbor) || !inhabited[neighbor]) continue
				seen.add(neighbor)
				next.push(neighbor)
			}
		next.sort((a, b) => a - b)
		for (const province of next) if (accept(province)) return province
		frontier = next
	}
	return -1
}

function buildFolk({ params, inhabited, foraging, covered }: BuildFolkParams): {
	assignment: Int32Array
	folk: FolkReligion[]
} {
	const { provinces, cultures, heritages, population, urbanPopulation } = params
	const heritageOf = (province: number) => {
		const culture = cultures.assignment[province]
		return culture >= 0 ? heritages.assignment[culture] : -1
	}
	const { wayOfLife } = params
	const livelihood = (province: number) => {
		if (foraging[province]) return FORAGER_CLASS
		return wayOfLife.herd[province] > wayOfLife.farm[province]
			? HERDER_CLASS
			: FARMER_CLASS
	}
	const key = new Int32Array(provinces.count).fill(-1)
	for (let province = 0; province < provinces.count; province++) {
		if (!inhabited[province] || covered[province] >= 0) continue
		key[province] =
			(heritageOf(province) + 1) * CLASS_COUNT + livelihood(province)
	}
	const component = mergeSmallFolk({
		provinces,
		inhabited,
		key,
		component: labelComponents({ provinces, key }),
	})
	const sourceOf: number[] = []
	const residents = (province: number) =>
		population.population[province] + urbanPopulation[province]
	for (let province = 0; province < provinces.count; province++) {
		const c = component[province]
		if (c < 0) continue
		const best = sourceOf[c]
		if (best === undefined || residents(province) > residents(best))
			sourceOf[c] = province
	}
	const folk = sourceOf
		.map((source): FolkReligion => {
			const forager = key[source] % CLASS_COUNT === FORAGER_CLASS
			return {
				source,
				heritage: heritageOf(source),
				forager,
			}
		})
		.sort((a, b) => a.heritage - b.heritage || a.source - b.source)
	const order = new Int32Array(sourceOf.length)
	const bySource = new Map(folk.map((entry, index) => [entry.source, index]))
	for (let c = 0; c < sourceOf.length; c++)
		order[c] = bySource.get(sourceOf[c]) as number
	const assignment = new Int32Array(provinces.count).fill(-1)
	for (let province = 0; province < provinces.count; province++)
		if (component[province] >= 0)
			assignment[province] = order[component[province]]
	return { assignment, folk }
}

function reachableCosts({
	source,
	edges,
	inhabited,
	maxCost,
}: ReachableCostsParams): Map<number, number> {
	const costs = new Map([[source, 0]])
	const heap = new PriorityHeap<number>()
	heap.push(0, source)
	for (let next = heap.pop(); next; next = heap.pop()) {
		const { key: cost, value: province } = next
		if (cost !== costs.get(province)) continue
		for (
			let j = edges.adjOffset[province];
			j < edges.adjOffset[province + 1];
			j++
		) {
			const neighbor = edges.adjList[j]
			const reached = cost + edges.cost[j]
			if (
				!inhabited[neighbor] ||
				reached > maxCost ||
				reached >= (costs.get(neighbor) ?? Infinity)
			)
				continue
			costs.set(neighbor, reached)
			heap.push(reached, neighbor)
		}
	}
	return costs
}

function selectSources({
	candidates,
	edges,
	inhabited,
	foraging,
}: SelectSourcesParams): SourceSelection {
	const reachKm = ROUTE_TUNING.land.minorMaxLengthKm
	const order = candidates
		.slice()
		.sort(
			(a, b) =>
				Number(b.cradle) - Number(a.cradle) ||
				b.urbanPopulation - a.urbanPopulation ||
				a.province - b.province,
		)
	const accepted: RetainedCandidate[] = []
	const near = new Map<number, NearSource[]>()
	for (const candidate of order) {
		const links: NearSource[] = []
		if (
			accepted.length > 0 &&
			inhabited[candidate.province] &&
			!foraging[candidate.province]
		) {
			const costs = reachableCosts({
				source: candidate.province,
				edges,
				inhabited,
				maxCost: reachKm,
			})
			for (const other of accepted) {
				const cost = costs.get(other.province)
				if (cost !== undefined) links.push({ source: other.province, cost })
			}
			if (links.some((link) => link.cost <= reachKm * ABSORB_REACH_SHARE))
				continue
		}
		accepted.push(candidate)
		near.set(candidate.province, links)
	}
	return { accepted, near }
}

function steerTypes({
	units,
	techLevel,
	leaderLevel,
	animisticResidents,
	totalResidents,
	seed,
}: SteerTypesParams): Map<number, number> {
	const share = RELIGION.typeWeights({ techLevel: leaderLevel })
	const shareTotal = share.reduce((sum, weight) => sum + weight, 0)
	const animisticTarget = Math.max(
		animisticResidents,
		(share[ANIMISTIC] / shareTotal) * totalResidents,
	)
	const otherShare = shareTotal - share[ANIMISTIC]
	const target = share.map((weight, type) =>
		type === ANIMISTIC
			? animisticTarget
			: otherShare > 0
				? (weight / otherShare) * (totalResidents - animisticTarget)
				: 0,
	)
	const assigned = share.map(() => 0)
	assigned[ANIMISTIC] = animisticResidents
	const typeOf = new Map<number, number>()
	const ordered = units
		.slice()
		.sort((a, b) => b.residents - a.residents || a.source - b.source)
	for (const unit of ordered) {
		const local = RELIGION.typeWeights({
			techLevel: localTechLevel({ techLevel, province: unit.source }),
		})
		const steered = local.map(
			(weight, type) => weight * Math.max(0, target[type] - assigned[type]),
		)
		const type = WEIGHTED_SAMPLING.pick({
			weights: steered.some((weight) => weight > 0) ? steered : local,
			roll: HASH.unit({ seed, channel: unit.channel, salt: unit.source }),
		})
		typeOf.set(unit.source, type)
		assigned[type] += unit.residents
	}
	return typeOf
}

function assignLineages({
	accepted,
	near,
	typeOf,
}: AssignLineagesParams): Lineages {
	const heads: number[] = []
	const headOf = new Map<number, number>()
	for (const source of accepted) {
		let nearest: NearSource | null = null
		for (const link of near.get(source.province) ?? []) {
			if (headOf.get(link.source) !== link.source) continue
			if (typeOf.get(link.source) !== typeOf.get(source.province)) continue
			if (nearest === null || link.cost < nearest.cost) nearest = link
		}
		if (nearest === null) heads.push(source.province)
		headOf.set(source.province, nearest?.source ?? source.province)
	}
	const familyOfHead = new Map(
		heads
			.slice()
			.sort((a, b) => a - b)
			.map((head, family) => [head, family]),
	)
	const familyOfSource = new Map<number, number>()
	for (const [source, head] of headOf)
		familyOfSource.set(source, familyOfHead.get(head) as number)
	return { familyOfSource, heads: new Set(heads) }
}

function groupFolk({
	provinces,
	assignment,
	folk,
	types,
	firstFamily,
	seed,
}: GroupFolkParams): Int32Array {
	if (folk.length === 0) return new Int32Array(0)
	const folkAdjacency = GRAPH_PARTITION.partitionAdjacency({
		count: folk.length,
		assignment,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
	})
	const adjOffset = new Int32Array(folk.length + 1)
	const kept: number[] = []
	for (let index = 0; index < folk.length; index++) {
		for (
			let j = folkAdjacency.adjOffset[index];
			j < folkAdjacency.adjOffset[index + 1];
			j++
		) {
			const neighbor = folkAdjacency.adjList[j]
			if (types[neighbor] === types[index]) kept.push(neighbor)
		}
		adjOffset[index + 1] = kept.length
	}
	const adjList = Int32Array.from(kept)
	const grouped = GRAPH_PARTITION.computeGraphPartition({
		nodeCount: folk.length,
		adjOffset,
		adjList,
		active: new Uint8Array(folk.length).fill(1),
		targetCount: Math.max(
			1,
			Math.floor(folk.length / FOLK_RELIGIONS_PER_FAMILY),
		),
		seed: seed + FOLK_FAMILY_CHANNEL,
	})
	const lowestSource = new Int32Array(grouped.count).fill(provinces.count)
	folk.forEach((entry, index) => {
		const group = grouped.assignment[index]
		lowestSource[group] = Math.min(lowestSource[group], entry.source)
	})
	const rank = Array.from(lowestSource.keys()).sort(
		(a, b) => lowestSource[a] - lowestSource[b],
	)
	const familyOfGroup = new Int32Array(grouped.count)
	rank.forEach((group, index) => {
		familyOfGroup[group] = firstFamily + index
	})
	return Int32Array.from(grouped.assignment, (group) => familyOfGroup[group])
}

function buildPartition({
	provinces,
	assignment,
	sources,
	religionFamilies,
	familyCount,
	seed,
}: BuildPartitionParams): GenesisPartition {
	const count = sources.length
	const size = new Int32Array(count)
	for (const religion of assignment) if (religion >= 0) size[religion]++
	const { adjOffset, adjList } = GRAPH_PARTITION.partitionAdjacency({
		count,
		assignment,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
	})
	const { blendSecondary, blendWeight } = computePartitionBorderBlend({
		nodeCount: provinces.count,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		assignment,
		partitionSize: size,
		seed: seed + BLEND_CHANNEL,
	})
	const identitySeed = seed + IDENTITY_CHANNEL
	const familyColors = GRAPH_PARTITION.generatePartitionColors({
		count: familyCount,
		rng: RNG.createRng({ seed: identitySeed }),
	})
	return {
		assignment,
		seeds: sources,
		languageSeeds: IDENTITY_SEEDS.buildIdentitySeeds({
			count,
			seed: identitySeed,
		}),
		nameSeeds: IDENTITY_SEEDS.buildIdentitySeeds({
			count,
			seed: identitySeed + NAME_SEED_OFFSET,
		}),
		count,
		adjOffset,
		adjList,
		size,
		colors: GRAPH_PARTITION.deriveChildColors({
			childCount: count,
			childToParent: religionFamilies,
			parentColors: familyColors,
			seed: identitySeed,
		}),
		blendSecondary,
		blendWeight,
	}
}

// A people converts as a whole, and stays converted at every later tech level.
function convertedForagers({
	foraging,
	cultures,
	leaderLevel,
	seed,
}: ConvertedForagersParams): Uint8Array {
	const share = MATH.piecewise({ ...CONVERSION, x: leaderLevel })
	return foraging.map((on, province) => {
		const culture = cultures.assignment[province]
		return on &&
			culture >= 0 &&
			HASH.unit({ seed, channel: CONVERSION_CHANNEL, salt: culture }) < share
			? 1
			: 0
	})
}

// Settlers bring their capital's religion. A native religion keeps the province
// it was born in, so none disappears.
function settleReligions({
	assignment,
	sources,
	settlerHome,
}: SettleReligionsParams): Int32Array {
	if (!settlerHome) return assignment
	const birthplaces = new Set(sources)
	return assignment.map((religion, province) => {
		const home = settlerHome[province]
		if (home < 0 || religion < 0 || birthplaces.has(province)) return religion
		return assignment[home] >= 0 ? assignment[home] : religion
	})
}

function place(params: PlaceReligionsParams): ReligionPlacement {
	const { provinces, population, urbanPopulation, seed } = params
	const count = provinces.count
	const inhabited = Uint8Array.from(population.population, (people) =>
		people > 0 ? 1 : 0,
	)
	const foraging = Uint8Array.from({ length: count }, (_, province) =>
		inhabited[province] &&
		FARMING_WAY_OF_LIFE.foraging({ field: params.wayOfLife, province })
			? 1
			: 0,
	)
	const residents = (province: number) =>
		population.population[province] + urbanPopulation[province]

	const landComponent = labelComponents({
		provinces,
		key: Int32Array.from(inhabited, (value) => value - 1),
	})
	const thinned = thinCandidates({
		candidates: findCandidates({
			inhabited,
			foraging,
			population,
			urbanPopulation,
			leaderLevel: params.leaderLevel,
		}),
		component: landComponent,
		techLevel: population.techLevel,
		provinces,
		r_xyz: params.r_xyz,
		planetRadiusKm: params.planetRadiusKm,
	})
	const edges = TRAVEL_COST.faithEdges({
		provinces,
		r_xyz: params.r_xyz,
		radiusKm: params.planetRadiusKm,
		topography: params.topography,
		vegetation: params.vegetation,
		coastal: params.coastal,
		riverVisible: params.riverVisible,
		routes: params.routes,
		inhabited,
	})
	const { accepted, near } = selectSources({
		candidates: thinned.filter((candidate) => candidate.retained),
		edges,
		inhabited,
		foraging,
	})

	const priority = accepted
		.slice()
		.sort(
			(a, b) =>
				b.urbanPopulation - a.urbanPopulation || a.province - b.province,
		)
	const growth: WeightedPartitionParams = {
		nodeCount: count,
		adjOffset: edges.adjOffset,
		adjList: edges.adjList,
		edgeCost: edges.cost,
		active: inhabited,
		transit: foraging,
		seeding: {
			kind: "fixed",
			seeds: Int32Array.from(priority, (source) => source.province),
		},
		strength: "uniform",
		maxCost: ROUTE_TUNING.land.minorMaxLengthKm,
		seed,
	}
	const spread = GRAPH_PARTITION.computeWeightedPartition(growth)
	const converted = convertedForagers({
		foraging,
		cultures: params.cultures,
		leaderLevel: params.leaderLevel,
		seed,
	})
	// Missions reach converted peoples at any distance; other spread keeps its limit.
	const missions = converted.includes(1)
		? GRAPH_PARTITION.computeWeightedPartition({
				...growth,
				transit: foraging.map((on, province) =>
					on && !converted[province] ? 1 : 0,
				),
				maxCost: Number.POSITIVE_INFINITY,
			})
		: null
	const founderSources = Int32Array.from(
		accepted.map((source) => source.province).sort((a, b) => a - b),
	)
	const idOfSource = new Map(
		Array.from(founderSources, (source, id) => [source, id]),
	)
	const covered = new Int32Array(count).fill(-1)
	for (let province = 0; province < count; province++) {
		const owner =
			missions && converted[province]
				? missions.assignment[province]
				: spread.assignment[province]
		if (owner >= 0 && inhabited[province])
			covered[province] = idOfSource.get(priority[owner].province) as number
	}

	const { assignment: folkAssignment, folk } = buildFolk({
		params,
		inhabited,
		foraging,
		covered,
	})
	const founderCount = founderSources.length
	const assignment = Int32Array.from(covered, (religion, province) =>
		religion >= 0
			? religion
			: folkAssignment[province] >= 0
				? founderCount + folkAssignment[province]
				: -1,
	)

	const unitResidents = new Float64Array(founderCount + folk.length)
	let totalResidents = 0
	for (let province = 0; province < count; province++) {
		if (assignment[province] < 0) continue
		unitResidents[assignment[province]] += residents(province)
		totalResidents += residents(province)
	}
	let animisticResidents = 0
	const units: SteeredUnit[] = []
	founderSources.forEach((source, id) => {
		units.push({
			source,
			residents: unitResidents[id],
			channel: FOUNDING_CHANNEL,
		})
	})
	folk.forEach((entry, index) => {
		const unitTotal = unitResidents[founderCount + index]
		if (entry.forager) animisticResidents += unitTotal
		else
			units.push({
				source: entry.source,
				residents: unitTotal,
				channel: FOLK_CHANNEL,
			})
	})
	const typeOf = steerTypes({
		units,
		techLevel: population.techLevel,
		leaderLevel: params.leaderLevel,
		animisticResidents,
		totalResidents,
		seed,
	})

	const lineages = assignLineages({ accepted, near, typeOf })
	const candidates: FoundingCandidate[] = thinned.map((candidate) => ({
		province: candidate.province,
		urbanPopulation: candidate.urbanPopulation,
		techLevel: localTechLevel({
			techLevel: population.techLevel,
			province: candidate.province,
		}),
		cradle: candidate.cradle,
		drawnType: typeOf.get(candidate.province) ?? -1,
		outcome: !candidate.retained
			? "thinned"
			: !lineages.familyOfSource.has(candidate.province)
				? "absorbed"
				: lineages.heads.has(candidate.province)
					? "founded"
					: "branch",
	}))

	const lineageCount = lineages.heads.size
	const folkTypes = Uint8Array.from(folk, (entry) =>
		entry.forager ? ANIMISTIC : (typeOf.get(entry.source) as number),
	)
	const folkFamilies = groupFolk({
		provinces,
		assignment: folkAssignment,
		folk,
		types: folkTypes,
		firstFamily: lineageCount,
		seed,
	})
	const sources = Int32Array.from([
		...founderSources,
		...folk.map((entry) => entry.source),
	])
	const religionFamilies = Int32Array.from([
		...Array.from(
			founderSources,
			(source) => lineages.familyOfSource.get(source) as number,
		),
		...folkFamilies,
	])
	const religionTypes = Uint8Array.from([
		...Array.from(founderSources, (source) => typeOf.get(source) as number),
		...folkTypes,
	])

	const foragerCrossed: number[] = []
	for (let province = 0; province < count; province++)
		if (foraging[province] && Number.isFinite(spread.cost[province]))
			foragerCrossed.push(province)
	const foragerConverted = Int32Array.from(converted.keys()).filter(
		(province) => converted[province] && covered[province] >= 0,
	)

	return {
		religions: buildPartition({
			provinces,
			assignment: settleReligions({
				assignment,
				sources,
				settlerHome: params.settlerHome,
			}),
			sources,
			religionFamilies,
			familyCount: folkFamilies.reduce(
				(total, family) => Math.max(total, family + 1),
				lineageCount,
			),
			seed,
		}),
		religionFamilies,
		religionTypes,
		diagnostics: {
			candidates,
			founderCount,
			lineageCount,
			folkCount: folk.length,
			cost: spread.cost,
			foragerCrossed: Int32Array.from(foragerCrossed),
			foragerConverted,
		},
	}
}

export const RELIGION_PLACEMENT = { place, citySpacingKm }
