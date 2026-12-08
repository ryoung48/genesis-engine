import { DISTRIBUTION_TARGETS } from "@/model/history/sim/nations/calibration"
import { DISTRIBUTION_PROJECTION } from "@/model/history/sim/nations/calibration/projection"
import { COLORING } from "@/model/history/sim/nations/coloring"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import type {
	AssembleNationsParams,
	BuildNationPlanParams,
	BuildTitlesParams,
	ComputeNationsParams,
	IntegerMassParams,
	SeatNameSeedsParams,
	SpreadBucketSizesParams,
} from "@/model/history/sim/nations/types"
import { IDENTITY_SEEDS } from "@/model/shared/random/identity-seeds"
import { DEJURE } from "@/model/society/dejure"
import { HOLDING } from "@/model/society/dejure/holding"
import { HIERARCHY } from "@/model/society/hierarchy"
import type { GenesisNationHierarchy } from "@/model/society/types"
import { WATER_ACCESS } from "@/model/society/water-access"

function computeNations(params: ComputeNationsParams): GenesisNationHierarchy {
	const {
		provinces,
		coastal,
		riverVisible,
		waterAccess: providedWaterAccess,
		provinceContinent,
		habitability,
		r_xyz,
	} = params
	const maxSpreadRad = PLACEMENT.maxSpreadRad(params.planetRadiusKm)
	const provinceCount = provinces.count
	if (provinceCount === 0) return emptyPartition(provinceCount)

	const active = new Uint8Array(provinceCount)
	const waterAccess =
		providedWaterAccess ??
		WATER_ACCESS.computeProvinceWaterAccess({
			provinces,
			oceanCoastal: coastal,
			lakeCoastal: new Uint8Array(provinceCount),
			riverVisible,
		}).waterAccess
	let activeCount = 0
	for (let p = 0; p < provinceCount; p++) {
		if (provinces.desolate[p]) continue
		if (params.activeMask && !params.activeMask[p]) continue
		active[p] = 1
		activeCount++
	}
	if (activeCount === 0) return emptyPartition(provinceCount)

	const { titles, titleMembers } = buildTitles({
		provinces,
		active,
		habitability,
		waterAccess,
	})
	const plan = buildNationPlan({
		total: activeCount,
		nationPercentages: params.nationPercentages,
		nationBuckets: params.nationBuckets,
	})
	let targetAreasKm2: number[] | undefined
	if (params.calibrationYear !== undefined && provinces.areaKm2) {
		let activeArea = 0
		for (let p = 0; p < provinceCount; p++)
			if (active[p]) activeArea += provinces.areaKm2[p]
		const capacity = Math.round(activeArea / 10000)
		if (capacity > 0) {
			const profile = DISTRIBUTION_TARGETS.profile({
				year: params.calibrationYear,
			})
			const projected = DISTRIBUTION_PROJECTION.projectComponent({
				capacity,
				profile,
			})
			targetAreasKm2 = projected.sizes
				.sort((a, b) => b - a)
				.map((size) => size * 10000)
			const meanArea = activeArea / activeCount
			plan.targets = targetAreasKm2.map((area) =>
				Math.max(1, Math.round(area / meanArea)),
			)
			plan.targetProvinceMass = projected.territoryShares
				.slice()
				.reverse()
				.map((share) => (share * activeArea) / 10000)
		}
	}
	const { assignment, seeds, sizes } = PLACEMENT.placeCountries({
		provinces,
		active,
		habitability,
		waterAccess,
		provinceContinent,
		migrationWave: params.migrationWave,
		r_xyz,
		seed: params.seed,
		maxSpreadRad,
		targets: plan.targets,
		targetAreasKm2,
		policy: { kind: "simulation", titles, titleMembers },
		agrarian: params.agrarian,
	})
	if (
		(globalThis as { process?: { env: Record<string, string | undefined> } })
			.process?.env.REALM_EXP !== "base"
	)
		PLACEMENT.partitionRealms({
			provinces,
			titles,
			assignment,
			seeds,
			sizes,
			budgets: plan.targetProvinceMass,
			buckets: params.nationBuckets,
			areaWeighted: targetAreasKm2 !== undefined,
			maxNations: targetAreasKm2?.length,
			habitability,
			coastal,
			agrarian: params.agrarian,
		})

	compactZeroSizeNations({ seeds, sizes, assignment })

	const nationTypes = GOVERNMENT.assign({
		seeds,
		size: Int32Array.from(sizes),
		leadingTechLevel: params.leadingTechLevel,
		waterAccess,
		migrationWave: params.migrationWave,
		seed: params.seed,
	})
	return assemble({
		provinces,
		titles,
		titleMembers,
		habitability,
		assignment,
		seeds,
		sizes,
		nationTypes,
		nationColonizer: new Int32Array(seeds.length).fill(-1),
		waterAccess,
		seed: params.seed,
	})
}

function buildTitles({
	provinces,
	active,
	habitability,
	waterAccess,
}: BuildTitlesParams) {
	const provinceCount = provinces.count
	const titles = DEJURE.build({
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		active,
		habitability,
		waterAccess,
		provinceCount,
	})
	return { titles, titleMembers: DEJURE.membersOf({ titles, provinceCount }) }
}

function assemble({
	provinces,
	titles,
	titleMembers,
	habitability,
	assignment,
	seeds,
	sizes,
	nationTypes,
	nationColonizer,
	waterAccess,
	seed,
}: AssembleNationsParams): GenesisNationHierarchy {
	const provinceCount = provinces.count
	const nationCount = seeds.length
	const size = Int32Array.from(sizes)

	const adjSets: Set<number>[] = new Array(nationCount)
	for (let i = 0; i < nationCount; i++) adjSets[i] = new Set()
	for (let p = 0; p < provinceCount; p++) {
		const n1 = assignment[p]
		if (n1 < 0) continue
		for (
			let j = provinces.adjOffset[p], jEnd = provinces.adjOffset[p + 1];
			j < jEnd;
			j++
		) {
			const n2 = assignment[provinces.adjList[j]]
			if (n2 >= 0 && n2 !== n1) adjSets[n1].add(n2)
		}
	}

	const adjOffset = new Int32Array(nationCount + 1)
	let totalAdj = 0
	for (let i = 0; i < nationCount; i++) {
		totalAdj += adjSets[i].size
		adjOffset[i + 1] = totalAdj
	}
	const adjList = new Int32Array(totalAdj)
	for (let i = 0; i < nationCount; i++) {
		let wi = adjOffset[i]
		for (const nb of adjSets[i]) adjList[wi++] = nb
	}
	const nationMembers = COLORING.groupByNation({
		assignment,
		nationCount,
		provinceCount,
	})
	const ownerOf = new Int32Array(provinceCount).fill(-1)
	for (let province = 0; province < provinceCount; province++)
		if (assignment[province] >= 0)
			ownerOf[province] = seeds[assignment[province]]
	const urbanPop = new Float32Array(provinceCount)
	const allTitles = Array.from({ length: titles.count }, (_, title) => title)
	let rank = DEJURE.seatRank({ titles, provinceCount, heldOnly: false })
	for (let pass = 0; pass < 2; pass++) {
		HOLDING.settleTitles({
			titles,
			members: titleMembers,
			provinceCount,
			ownerOf,
			rank,
			habitability,
			urbanPop,
			waterAccess,
			touched: allTitles,
		})
		rank = DEJURE.seatRank({ titles, provinceCount, heldOnly: true })
	}
	const parent = new Int32Array(provinceCount).fill(-1)
	const district = new Uint8Array(provinceCount)
	for (let nation = 0; nation < nationCount; nation++)
		DEJURE.deriveParents({
			titles,
			provinceCount,
			rank,
			ownerOf,
			members: nationMembers[nation],
			root: seeds[nation],
			parent,
			district,
			adjOffset: provinces.adjOffset,
			adjList: provinces.adjList,
		})
	const depth = DEJURE.depthOfParents({ parent })

	const { childOffset, childList } = HIERARCHY.buildChildrenCSR({
		parent,
		provinceCount,
	})
	const sovereign = HIERARCHY.buildSovereign({ parent, provinceCount })
	for (let p = 0; p < provinceCount; p++) {
		if (assignment[p] < 0) sovereign[p] = -1
	}
	const gravity = HIERARCHY.computeGravity({
		habitability,
		childOffset,
		childList,
		depth,
		rank,
		provinceCount,
	})

	const governmentType = new Uint8Array(provinceCount)
	GOVERNMENT.writeProvinceTypes({ assignment, nationTypes, governmentType })

	return {
		assignment,
		seeds: new Int32Array(seeds),
		languageSeeds: new Int32Array(0),
		nameSeeds: seatNameSeeds({ provinceCount, seeds, seed }),
		count: nationCount,
		adjOffset,
		adjList,
		size,
		colors: COLORING.seatColors({ seeds, provinceColors: provinces.colors }),
		parent,
		depth,
		childOffset,
		childList,
		sovereign,
		gravity,
		titles,
		governmentType,
		nationColonizer,
	}
}

function seatNameSeeds({
	provinceCount,
	seeds,
	seed,
}: SeatNameSeedsParams): Int32Array {
	const all = IDENTITY_SEEDS.buildIdentitySeeds({
		count: provinceCount,
		seed: seed + 4103,
	})
	return Int32Array.from(seeds, (seat) => all[seat])
}

function compactZeroSizeNations(params: {
	seeds: number[]
	sizes: number[]
	assignment: Int32Array
}): void {
	const { seeds, sizes, assignment } = params
	const remap = new Int32Array(seeds.length).fill(-1)
	const newSeeds: number[] = []
	const newSizes: number[] = []
	for (let i = 0; i < seeds.length; i++) {
		if (sizes[i] <= 0) continue
		remap[i] = newSeeds.length
		newSeeds.push(seeds[i])
		newSizes.push(sizes[i])
	}
	if (newSeeds.length === seeds.length) return

	for (let p = 0; p < assignment.length; p++) {
		const n = assignment[p]
		if (n >= 0) assignment[p] = remap[n]
	}
	seeds.length = 0
	seeds.push(...newSeeds)
	sizes.length = 0
	sizes.push(...newSizes)
}

function integerMass({ total, weights }: IntegerMassParams): number[] {
	const raw = weights.map((weight) => weight * total)
	const base = raw.map((value) => Math.floor(value))
	let remainder = total - base.reduce((sum, value) => sum + value, 0)
	const order = raw
		.map((value, idx) => ({ idx, remainder: value - base[idx] }))
		.sort((a, b) => b.remainder - a.remainder)
	for (let i = 0; i < order.length && remainder > 0; i++, remainder--) {
		base[order[i].idx] += 1
	}
	return base
}

function buildNationPlan({
	total,
	nationPercentages,
	nationBuckets,
}: BuildNationPlanParams): {
	targetProvinceMass: number[]
	targetNationCount: number[]
	targets: number[]
} {
	const budgets = integerMass({ total, weights: nationPercentages })
	const buckets = nationBuckets
	const targetNationCount = new Array<number>(buckets.length).fill(0)
	const targets: number[] = []
	for (let i = 0; i < budgets.length; i++) {
		const budget = budgets[i]
		if (budget <= 0) continue
		const [minSize, maxSize] = buckets[i]
		if (budget <= minSize) {
			targets.push(budget)
			targetNationCount[i] = 1
			continue
		}
		const avg = (minSize + maxSize) / 2
		const minCount = Math.max(1, Math.ceil(budget / maxSize))
		const maxCount = Math.max(1, Math.floor(budget / minSize))
		const count = Math.max(
			minCount,
			Math.min(maxCount, Math.round(budget / avg)),
		)
		targetNationCount[i] = count
		const sizes = spreadBucketSizes({ budget, minSize, maxSize, count })
		for (let j = 0; j < count; j++) targets.push(sizes[j])
	}
	return {
		targetProvinceMass: budgets,
		targetNationCount,
		targets: targets.sort((a, b) => b - a),
	}
}

function spreadBucketSizes({
	budget,
	minSize,
	maxSize,
	count,
}: SpreadBucketSizesParams): Int32Array {
	if (count <= 1)
		return new Int32Array([Math.max(minSize, Math.min(maxSize, budget))])

	const sizes = new Int32Array(count)
	const span = maxSize - minSize
	for (let i = 0; i < count; i++) {
		const t = count === 1 ? 0.5 : i / (count - 1)
		sizes[i] = Math.round(minSize + span * t)
	}

	let remaining = budget - sizes.reduce((sum, value) => sum + value, 0)
	while (remaining !== 0) {
		let changed = false
		if (remaining > 0) {
			const order = Array.from({ length: count }, (_, idx) => idx).sort(
				(a, b) => {
					if (sizes[a] !== sizes[b]) return sizes[a] - sizes[b]
					return a - b
				},
			)
			for (let i = 0; i < order.length && remaining > 0; i++) {
				const idx = order[i]
				if (sizes[idx] >= maxSize) continue
				sizes[idx]++
				remaining--
				changed = true
			}
		} else {
			const order = Array.from({ length: count }, (_, idx) => idx).sort(
				(a, b) => {
					if (sizes[a] !== sizes[b]) return sizes[b] - sizes[a]
					return a - b
				},
			)
			for (let i = 0; i < order.length && remaining < 0; i++) {
				const idx = order[i]
				if (sizes[idx] <= minSize) continue
				sizes[idx]--
				remaining++
				changed = true
			}
		}
		if (!changed) break
	}

	return sizes
}

function emptyPartition(nodeCount: number): GenesisNationHierarchy {
	return {
		assignment: new Int32Array(nodeCount).fill(-1),
		seeds: new Int32Array(0),
		languageSeeds: new Int32Array(0),
		nameSeeds: new Int32Array(0),
		count: 0,
		adjOffset: new Int32Array(1),
		adjList: new Int32Array(0),
		size: new Int32Array(0),
		colors: new Float32Array(0),
		parent: new Int32Array(nodeCount).fill(-1),
		depth: new Int32Array(nodeCount),
		childOffset: new Int32Array(nodeCount + 1),
		childList: new Int32Array(0),
		sovereign: new Int32Array(nodeCount).fill(-1),
		gravity: new Float32Array(nodeCount),
		titles: {
			count: 0,
			tier: new Uint8Array(0),
			seat: new Int32Array(0),
			holder: new Int32Array(0),
			regionOf: new Int32Array(0),
		},
		governmentType: new Uint8Array(nodeCount),
		nationColonizer: new Int32Array(0),
	}
}

export const NATIONS = {
	computeNations,
	assemble,
	buildTitles,
	emptyPartition,
}
