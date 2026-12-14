import type {
	AllocateSeedsParams,
	ComponentsParams,
	GeneratePartitionColorsParams,
	GraphPartitionParams,
	HslToRgbParams,
	PartitionAdjacency,
	PartitionAdjacencyParams,
	QueueEntry,
	RgbToHslParams,
	ShuffleActiveParams,
	SpacedSeedsParams,
	WeightedPartition,
	WeightedPartitionParams,
} from "@/model/history/sim/graph-partition/types"
import { PriorityHeap } from "@/model/shared/min-heap"
import { IDENTITY_SEEDS } from "@/model/shared/random/identity-seeds"
import { RNG } from "@/model/shared/random/rng"
import type { GenesisPartition } from "@/model/society/types"

function computeGraphPartition({
	nodeCount,
	adjOffset,
	adjList,
	active,
	targetCount,
	seed,
}: GraphPartitionParams): GenesisPartition {
	let activeCount = 0
	for (let i = 0; i < nodeCount; i++) if (active[i]) activeCount++
	if (activeCount === 0) return emptyPartition(nodeCount)

	const rng = RNG.createRng({ seed })
	const desiredCount = Math.max(1, Math.min(activeCount, targetCount))
	const nodesPerPartition = Math.max(1, activeCount / desiredCount)
	const activeNodes = shuffleActive({ rng, nodeCount, active, activeCount })
	const seeds = spacedSeeds({
		nodes: activeNodes,
		nodeCount,
		adjOffset,
		adjList,
		active,
		desiredCount,
		spacing: hexSpacing(nodesPerPartition),
	})

	if (seeds.length === 0) {
		for (let i = 0; i < activeCount; i++) {
			seeds.push(activeNodes[i])
			break
		}
	}

	const assignment = new Int32Array(nodeCount).fill(-1)
	const queue: number[] = []
	for (let i = 0; i < seeds.length; i++) {
		const seedNode = seeds[i]
		assignment[seedNode] = i
		queue.push(seedNode)
	}

	let head = 0
	while (head < queue.length) {
		const curr = queue[head++]
		const group = assignment[curr]
		for (let j = adjOffset[curr], jEnd = adjOffset[curr + 1]; j < jEnd; j++) {
			const nb = adjList[j]
			if (!active[nb] || assignment[nb] >= 0) continue
			assignment[nb] = group
			queue.push(nb)
		}
	}

	// Active nodes still unreached here are in a connected component the
	// seed walk above never entered at all (e.g. an island whose adjacency
	// never touches any chosen seed's component) -- not just "far from a
	// seed" but graph-disconnected from every one of them, so no amount of
	// flood-fill from the existing seeds would ever reach them. Give each
	// such component its own seed so these don't end up with assignment -1
	// (population but no culture/religion/etc.).
	for (let i = 0; i < activeCount; i++) {
		const node = activeNodes[i]
		if (assignment[node] >= 0) continue
		const group = seeds.length
		seeds.push(node)
		assignment[node] = group
		queue.push(node)
		while (head < queue.length) {
			const curr = queue[head++]
			for (let j = adjOffset[curr], jEnd = adjOffset[curr + 1]; j < jEnd; j++) {
				const nb = adjList[j]
				if (!active[nb] || assignment[nb] >= 0) continue
				assignment[nb] = group
				queue.push(nb)
			}
		}
	}

	const count = seeds.length
	const size = new Int32Array(count)
	for (let i = 0; i < nodeCount; i++) {
		const group = assignment[i]
		if (group >= 0) size[group]++
	}

	const { adjOffset: groupAdjOffset, adjList: groupAdjList } =
		partitionAdjacency({ count, assignment, adjOffset, adjList })

	return {
		assignment,
		seeds: new Int32Array(seeds),
		languageSeeds: IDENTITY_SEEDS.buildIdentitySeeds({ count, seed }),
		nameSeeds: IDENTITY_SEEDS.buildIdentitySeeds({ count, seed: seed + 3109 }),
		count,
		adjOffset: groupAdjOffset,
		adjList: groupAdjList,
		size,
		colors: generatePartitionColors({ count, rng }),
	}
}

function hexSpacing(nodesPerPartition: number): number {
	// Maximum spacing where the hex exclusion ball (1 + 3s(s+1) nodes) still
	// fits within nodesPerPartition, so seed placement can always reach targetCount.
	return Math.max(
		0,
		Math.floor((-3 + Math.sqrt(12 * nodesPerPartition - 3)) / 6),
	)
}

function shuffleActive({
	rng,
	nodeCount,
	active,
	activeCount,
}: ShuffleActiveParams): Int32Array {
	const activeNodes = new Int32Array(activeCount)
	let wi = 0
	for (let i = 0; i < nodeCount; i++) if (active[i]) activeNodes[wi++] = i
	for (let i = activeCount - 1; i > 0; i--) {
		const j = rng.randint(0, i)
		const tmp = activeNodes[i]
		activeNodes[i] = activeNodes[j]
		activeNodes[j] = tmp
	}
	return activeNodes
}

function spacedSeeds({
	nodes,
	nodeCount,
	adjOffset,
	adjList,
	active,
	desiredCount,
	spacing,
}: SpacedSeedsParams): number[] {
	const claimed = new Uint8Array(nodeCount)
	const bfsDist = new Int32Array(nodeCount)
	const bfsQueue: number[] = []
	const seeds: number[] = []

	for (let i = 0; i < nodes.length; i++) {
		const node = nodes[i]
		if (claimed[node]) continue
		seeds.push(node)
		if (seeds.length >= desiredCount) break

		bfsQueue.length = 0
		bfsQueue.push(node)
		claimed[node] = 1
		bfsDist[node] = 0
		let head = 0
		while (head < bfsQueue.length) {
			const curr = bfsQueue[head++]
			if (bfsDist[curr] >= spacing) continue
			for (let j = adjOffset[curr], jEnd = adjOffset[curr + 1]; j < jEnd; j++) {
				const nb = adjList[j]
				if (!active[nb] || claimed[nb]) continue
				claimed[nb] = 1
				bfsDist[nb] = bfsDist[curr] + 1
				bfsQueue.push(nb)
			}
		}
		for (let j = 0; j < bfsQueue.length; j++) bfsDist[bfsQueue[j]] = 0
	}
	return seeds
}

const STRENGTH_SIGMA = 0.45
const STRENGTH_SEED_OFFSET = 104729

function gaussian(rng: { random(): number }): number {
	const u = 1 - rng.random()
	const v = rng.random()
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function activeComponents({
	nodeCount,
	adjOffset,
	adjList,
	active,
}: ComponentsParams): Int32Array {
	const component = new Int32Array(nodeCount).fill(-1)
	const stack: number[] = []
	let count = 0
	for (let start = 0; start < nodeCount; start++) {
		if (!active[start] || component[start] >= 0) continue
		component[start] = count
		stack.push(start)
		while (stack.length > 0) {
			const node = stack.pop() as number
			for (let j = adjOffset[node]; j < adjOffset[node + 1]; j++) {
				const nb = adjList[j]
				if (!active[nb] || component[nb] >= 0) continue
				component[nb] = count
				stack.push(nb)
			}
		}
		count++
	}
	return component
}

function allocateSeeds({
	weights,
	capacity,
	total,
}: AllocateSeedsParams): Int32Array {
	const count = weights.length
	const alloc = new Int32Array(count)
	let remaining = total
	while (remaining > 0) {
		let openWeight = 0
		for (let c = 0; c < count; c++)
			if (alloc[c] < capacity[c]) openWeight += weights[c]
		if (!(openWeight > 0)) break
		const fraction = new Float64Array(count)
		let given = 0
		for (let c = 0; c < count; c++) {
			if (alloc[c] >= capacity[c] || weights[c] <= 0) continue
			const quota = (remaining * weights[c]) / openWeight
			const base = Math.min(Math.floor(quota), capacity[c] - alloc[c])
			alloc[c] += base
			given += base
			fraction[c] = quota - Math.floor(quota)
		}
		let leftover = remaining - given
		const order: number[] = []
		for (let c = 0; c < count; c++)
			if (alloc[c] < capacity[c] && weights[c] > 0) order.push(c)
		order.sort((a, b) => fraction[b] - fraction[a] || a - b)
		for (const c of order) {
			if (leftover <= 0) break
			alloc[c]++
			leftover--
			given++
		}
		if (given === 0) break
		remaining -= given
	}
	return alloc
}

function targetSeeds(params: WeightedPartitionParams): number[] {
	const { nodeCount, active, seeding } = params
	if (seeding.kind !== "target") return Array.from(seeding.seeds)
	const { transit } = params
	let activeCount = 0
	for (let i = 0; i < nodeCount; i++)
		if (active[i] && !transit?.[i]) activeCount++
	if (activeCount === 0) return []
	const component = activeComponents(params)
	let componentCount = 0
	for (let i = 0; i < nodeCount; i++)
		componentCount = Math.max(componentCount, component[i] + 1)
	const capacity = new Int32Array(componentCount)
	const weights = new Float64Array(componentCount)
	for (let i = 0; i < nodeCount; i++) {
		const c = component[i]
		if (c < 0 || transit?.[i]) continue
		capacity[c]++
		weights[c] += seeding.nodeWeight ? seeding.nodeWeight[i] : 1
	}
	const desiredCount = Math.max(1, Math.min(activeCount, seeding.targetCount))
	const alloc = allocateSeeds({ weights, capacity, total: desiredCount })
	const rng = RNG.createRng({ seed: params.seed })
	const claimable = active.map((on, i) => (on && !transit?.[i] ? 1 : 0))
	const shuffled = shuffleActive({
		rng,
		nodeCount,
		active: claimable,
		activeCount,
	})
	const byComponent: number[][] = Array.from(
		{ length: componentCount },
		(): number[] => [],
	)
	for (const node of shuffled) byComponent[component[node]].push(node)
	const seeds: number[] = []
	for (let c = 0; c < componentCount; c++) {
		if (alloc[c] === 0) continue
		const nodes = Int32Array.from(byComponent[c])
		const chosen =
			seeding.spacing === "hex"
				? spacedSeeds({
						nodes,
						nodeCount,
						adjOffset: params.adjOffset,
						adjList: params.adjList,
						active,
						desiredCount: alloc[c],
						spacing: hexSpacing(Math.max(1, capacity[c] / alloc[c])),
					})
				: []
		const taken = new Set(chosen)
		for (let i = 0; chosen.length < alloc[c] && i < nodes.length; i++) {
			if (taken.has(nodes[i])) continue
			chosen.push(nodes[i])
		}
		seeds.push(...chosen)
	}
	return seeds
}

function beforeEntry(a: QueueEntry, b: QueueEntry): boolean {
	if (a.owner !== b.owner) return a.owner < b.owner
	return a.node < b.node
}

function computeWeightedPartition(
	params: WeightedPartitionParams,
): WeightedPartition {
	const { nodeCount, adjOffset, adjList, edgeCost, active, transit, maxCost } =
		params
	const seedNodes = targetSeeds(params)
	const count = seedNodes.length
	const strength = new Float64Array(count).fill(1)
	if (params.strength === "random") {
		const rng = RNG.createRng({ seed: params.seed + STRENGTH_SEED_OFFSET })
		for (let g = 0; g < count; g++)
			strength[g] = Math.exp(STRENGTH_SIGMA * gaussian(rng))
	}

	const assignment = new Int32Array(nodeCount).fill(-1)
	const cost = new Float64Array(nodeCount).fill(Number.POSITIVE_INFINITY)
	const transitSettled = new Set<number>()
	const heap = new PriorityHeap<QueueEntry>()

	const expand = (entry: QueueEntry) => {
		const { node, owner } = entry
		for (let j = adjOffset[node]; j < adjOffset[node + 1]; j++) {
			const nb = adjList[j]
			if (!active[nb]) continue
			if (transit?.[nb]) {
				if (transitSettled.has(nb * count + owner)) continue
			} else if (assignment[nb] >= 0) continue
			const next = entry.cost + edgeCost[j] / strength[owner]
			if (next > maxCost) continue
			heap.push(next, { cost: next, node: nb, owner })
		}
	}
	const live = (entry: QueueEntry) =>
		transit?.[entry.node]
			? !transitSettled.has(entry.node * count + entry.owner)
			: assignment[entry.node] < 0

	const origins: QueueEntry[] = []
	for (let g = 0; g < count; g++) {
		const node = seedNodes[g]
		if (!active[node] || transit?.[node] || assignment[node] >= 0) continue
		assignment[node] = g
		cost[node] = 0
		origins.push({ cost: 0, node, owner: g })
	}
	for (const origin of origins) expand(origin)

	for (;;) {
		const first = heap.pop()
		if (!first) break
		if (!live(first.value)) continue
		const tied = [first.value]
		while (heap.peekKey() === first.key) {
			const next = (heap.pop() as { value: QueueEntry }).value
			if (live(next)) tied.push(next)
		}
		let best = tied[0]
		for (const entry of tied) if (beforeEntry(entry, best)) best = entry
		for (const entry of tied) if (entry !== best) heap.push(entry.cost, entry)
		if (transit?.[best.node]) {
			transitSettled.add(best.node * count + best.owner)
			if (best.cost < cost[best.node]) cost[best.node] = best.cost
		} else {
			assignment[best.node] = best.owner
			cost[best.node] = best.cost
		}
		expand(best)
	}

	return { assignment, seeds: Int32Array.from(seedNodes), cost, count }
}

function deriveChildColors(params: {
	childCount: number
	childToParent: Int32Array
	parentColors: Float32Array
	seed: number
}): Float32Array {
	const { childCount, childToParent, parentColors, seed } = params
	const colors = new Float32Array(childCount * 3)
	const groups = new Map<number, number[]>()
	const orphans: number[] = []
	for (let i = 0; i < childCount; i++) {
		const parent = childToParent[i]
		if (parent < 0) {
			// No parent (e.g. a zero-size/inactive partition node the parent
			// graph excluded) -- colors stays zero-initialized (black) unless
			// given its own fallback color below, so these don't render as
			// literal black on the map.
			orphans.push(i)
			continue
		}
		const siblings = groups.get(parent)
		if (siblings) siblings.push(i)
		else groups.set(parent, [i])
	}
	if (orphans.length > 0) {
		const rng = RNG.createRng({ seed: seed + 7919 })
		const goldenRatio = 0.618033988749895
		let hue = rng.random()
		for (const child of orphans) {
			hue = (hue + goldenRatio) % 1
			const sat = 0.45 + rng.random() * 0.3
			const lit = 0.4 + rng.random() * 0.25
			const [r, g, b] = hslToRgb({ h: hue * 360, s: sat, l: lit })
			colors[3 * child] = r
			colors[3 * child + 1] = g
			colors[3 * child + 2] = b
		}
	}

	for (const [parent, siblings] of groups) {
		const rng = RNG.createRng({ seed: seed + parent * 8191 })
		const [baseH, baseS, baseL] = rgbToHsl({
			r: parentColors[3 * parent],
			g: parentColors[3 * parent + 1],
			b: parentColors[3 * parent + 2],
		})
		const span = Math.min(0.05, 0.0125 * Math.max(1, siblings.length - 1))
		for (let i = 0; i < siblings.length; i++) {
			const child = siblings[i]
			const offset =
				siblings.length <= 1 ? 0 : (i / (siblings.length - 1) - 0.5) * 2 * span
			const hue = (baseH + offset + (rng.random() - 0.5) * 0.01 + 1) % 1
			const sat = clamp01(baseS + (rng.random() - 0.5) * 0.12)
			const lit = clamp01(baseL + (rng.random() - 0.5) * 0.14)
			const [r, g, b] = hslToRgb({ h: hue * 360, s: sat, l: lit })
			colors[3 * child] = r
			colors[3 * child + 1] = g
			colors[3 * child + 2] = b
		}
	}

	return colors
}

function hslToRgb({ h, s, l }: HslToRgbParams): [number, number, number] {
	const c = (1 - Math.abs(2 * l - 1)) * s
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
	const m = l - c / 2
	let r = 0
	let g = 0
	let b = 0
	if (h < 60) {
		r = c
		g = x
	} else if (h < 120) {
		r = x
		g = c
	} else if (h < 180) {
		g = c
		b = x
	} else if (h < 240) {
		g = x
		b = c
	} else if (h < 300) {
		r = x
		b = c
	} else {
		r = c
		b = x
	}
	return [r + m, g + m, b + m]
}

function generatePartitionColors({
	count,
	rng,
}: GeneratePartitionColorsParams): Float32Array {
	const colors = new Float32Array(count * 3)
	const goldenRatio = 0.618033988749895
	let hue = rng.random()
	for (let i = 0; i < count; i++) {
		hue = (hue + goldenRatio) % 1
		const sat = 0.45 + rng.random() * 0.3
		const lit = 0.4 + rng.random() * 0.25
		const [r, g, b] = hslToRgb({ h: hue * 360, s: sat, l: lit })
		colors[3 * i] = r
		colors[3 * i + 1] = g
		colors[3 * i + 2] = b
	}
	return colors
}

function rgbToHsl({ r, g, b }: RgbToHslParams): [number, number, number] {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const l = (max + min) / 2
	if (max === min) return [0, 0, l]

	const d = max - min
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
	let h = 0
	switch (max) {
		case r:
			h = (g - b) / d + (g < b ? 6 : 0)
			break
		case g:
			h = (b - r) / d + 2
			break
		default:
			h = (r - g) / d + 4
			break
	}
	return [h / 6, s, l]
}

function clamp01(value: number) {
	return Math.max(0, Math.min(1, value))
}

function emptyPartition(nodeCount: number): GenesisPartition {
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
	}
}

function partitionAdjacency({
	count,
	assignment,
	adjOffset,
	adjList,
}: PartitionAdjacencyParams): PartitionAdjacency {
	const neighbors: Set<number>[] = new Array(count)
	for (let i = 0; i < count; i++) neighbors[i] = new Set()
	for (let i = 0; i < assignment.length; i++) {
		const a = assignment[i]
		if (a < 0) continue
		for (let j = adjOffset[i], jEnd = adjOffset[i + 1]; j < jEnd; j++) {
			const b = assignment[adjList[j]]
			if (b >= 0 && b !== a) neighbors[a].add(b)
		}
	}

	const groupAdjOffset = new Int32Array(count + 1)
	let totalAdj = 0
	for (let i = 0; i < count; i++) {
		totalAdj += neighbors[i].size
		groupAdjOffset[i + 1] = totalAdj
	}
	const groupAdjList = new Int32Array(totalAdj)
	for (let i = 0; i < count; i++) {
		let idx = groupAdjOffset[i]
		for (const nb of neighbors[i]) groupAdjList[idx++] = nb
	}

	return { adjOffset: groupAdjOffset, adjList: groupAdjList }
}

export const GRAPH_PARTITION = {
	partitionAdjacency,
	computeGraphPartition,
	computeWeightedPartition,
	deriveChildColors,
	generatePartitionColors,
	hslToRgb,
	rgbToHsl,
	clamp01,
}
