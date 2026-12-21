import { Delaunay } from "d3-delaunay"
import { GALAXY_TOPOLOGY } from "@/model/celestial/galaxy/topology"
import type { SystemPositions } from "@/model/starreach/generation/placement/types"
import type {
	BridgeParams,
	ConnectParams,
	CoreCrossingParams,
	DetourParams,
	Edge,
	GrowStepParams,
	HyperlaneGraph,
	HyperlaneParams,
	PartitionGrowth,
	PartitionParams,
	PartitionRule,
	PruneParams,
} from "@/model/starreach/generation/hyperlanes/types"
import type { SharedRng } from "@/model/shared/random/rng"

const PRUNE_SHARE = 0.5

function delaunayEdges({ positions }: { positions: SystemPositions }): Edge[] {
	const n = positions.x.length
	const flat = new Float64Array(n * 2)
	for (let i = 0; i < n; i++) {
		flat[i * 2] = positions.x[i]!
		flat[i * 2 + 1] = positions.y[i]!
	}
	const { triangles } = new Delaunay(flat)
	const seen = new Set<number>()
	const edges: Edge[] = []
	for (let t = 0; t < triangles.length; t += 3) {
		for (let k = 0; k < 3; k++) {
			const u = triangles[t + k]!
			const v = triangles[t + ((k + 1) % 3)]!
			const a = Math.min(u, v)
			const b = Math.max(u, v)
			const key = a * n + b
			if (seen.has(key)) continue
			seen.add(key)
			edges.push({
				a,
				b,
				length: Math.hypot(
					positions.x[a]! - positions.x[b]!,
					positions.y[a]! - positions.y[b]!,
				),
			})
		}
	}
	return edges
}

function crossesCore({ positions, edge, coreRadius }: CoreCrossingParams): boolean {
	const ax = positions.x[edge.a]!
	const ay = positions.y[edge.a]!
	const dx = positions.x[edge.b]! - ax
	const dy = positions.y[edge.b]! - ay
	const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
	return Math.hypot(ax + t * dx, ay + t * dy) < coreRadius
}

function newGrowth({
	rule,
	rng,
}: {
	rule: PartitionRule
	rng: SharedRng
}): PartitionGrowth {
	return {
		method: rule.method,
		frontier: [],
		head: 0,
		size: 0,
		target: rng.randint(rule.minSystems, rule.maxSystems),
	}
}

function growOne({
	growth,
	partitionIndex,
	partitionOf,
	neighbors,
}: GrowStepParams): boolean {
	if (growth.size >= growth.target) return false
	while (true) {
		let node: number | undefined
		if (growth.method === "breadth_first") node = growth.frontier[growth.head++]
		else node = growth.frontier.pop()
		if (node === undefined) return false
		if (partitionOf[node]! !== -1) continue
		partitionOf[node] = partitionIndex
		growth.size++
		for (const nb of neighbors[node]!) {
			if (partitionOf[nb]! === -1) growth.frontier.push(nb)
		}
		return true
	}
}

function buildPartitions({
	config,
	homes,
	neighbors,
	rng,
}: PartitionParams): Int32Array {
	const n = neighbors.length
	const partitionOf = new Int32Array(n).fill(-1)
	const growths = Array.from({ length: homes.length }, () =>
		newGrowth({ rule: config.homeSystemPartitions, rng }),
	)
	homes.forEach((home, i) => {
		growths[i]!.frontier.push(home)
	})
	let active = true
	while (active) {
		active = false
		for (let i = 0; i < growths.length; i++) {
			if (
				growOne({
					growth: growths[i]!,
					partitionIndex: i,
					partitionOf,
					neighbors,
				})
			)
				active = true
		}
	}

	const indices: number[] = []
	for (let i = 0; i < n; i++) indices.push(i)
	let next = homes.length
	for (const seed of rng.shuffle(indices)) {
		if (partitionOf[seed]! !== -1) continue
		const growth = newGrowth({ rule: config.openSpacePartitions, rng })
		growth.frontier.push(seed)
		let grew = true
		while (grew) {
			grew = growOne({ growth, partitionIndex: next, partitionOf, neighbors })
		}
		next++
	}
	return partitionOf
}

function selectKeptEdges({
	config,
	edges,
	partitionOf,
	homeCount,
	rng,
}: BridgeParams): Edge[] {
	const kept: Edge[] = []
	const bridges = new Map<number, Edge[]>()
	const partitionCount = partitionOf.reduce((m, p) => Math.max(m, p + 1), 0)
	for (const edge of edges) {
		const pa = partitionOf[edge.a]!
		const pb = partitionOf[edge.b]!
		if (pa === pb) {
			kept.push(edge)
			continue
		}
		const key = Math.min(pa, pb) * partitionCount + Math.max(pa, pb)
		const bucket = bridges.get(key)
		if (bucket) bucket.push(edge)
		else bridges.set(key, [edge])
	}
	const homeRule = config.homeSystemPartitions
	const openRule = config.openSpacePartitions
	for (const [key, bucket] of bridges) {
		const pa = Math.floor(key / partitionCount)
		const pb = key % partitionCount
		const rule = pa < homeCount || pb < homeCount ? homeRule : openRule
		const quota = rng.randint(rule.minBridges, rule.maxBridges)
		bucket.sort((x, y) => x.length - y.length)
		for (let i = 0; i < Math.min(quota, bucket.length); i++)
			kept.push(bucket[i]!)
	}
	return kept
}

function hasDetour({
	adjacency,
	from,
	to,
	maxHops,
	scratch,
}: DetourParams): boolean {
	scratch.round++
	const { stamp, dist } = scratch
	const queue = [from]
	stamp[from] = scratch.round
	dist[from] = 0
	for (let head = 0; head < queue.length; head++) {
		const node = queue[head]!
		const d = dist[node]!
		if (d >= maxHops) continue
		for (const nb of adjacency.neighbors[node]!) {
			if (stamp[nb] === scratch.round) continue
			if (nb === to) return true
			stamp[nb] = scratch.round
			dist[nb] = d + 1
			queue.push(nb)
		}
	}
	return false
}

function prune({ config, kept, systemCount }: PruneParams): Edge[] {
	const adjacency = {
		neighbors: Array.from({ length: systemCount }, () => new Set<number>()),
	}
	for (const e of kept) {
		adjacency.neighbors[e.a]!.add(e.b)
		adjacency.neighbors[e.b]!.add(e.a)
	}
	const scratch = {
		stamp: new Int32Array(systemCount),
		dist: new Int32Array(systemCount),
		round: 0,
	}
	const byLength = [...kept].sort((x, y) => y.length - x.length)
	const attempts = Math.floor(byLength.length * PRUNE_SHARE)
	const removed = new Set<Edge>()
	for (let i = 0; i < attempts; i++) {
		const e = byLength[i]!
		const da = adjacency.neighbors[e.a]!.size
		const db = adjacency.neighbors[e.b]!.size
		const tooMany = config.hyperlaneGenRemoveTooManyEdges
		if (da < tooMany && db < tooMany) continue
		adjacency.neighbors[e.a]!.delete(e.b)
		adjacency.neighbors[e.b]!.delete(e.a)
		if (
			hasDetour({
				adjacency,
				from: e.a,
				to: e.b,
				maxHops: config.hyperlaneGenRemovedMaxDist,
				scratch,
			})
		) {
			removed.add(e)
		} else {
			adjacency.neighbors[e.a]!.add(e.b)
			adjacency.neighbors[e.b]!.add(e.a)
		}
	}
	return kept.filter((e) => !removed.has(e))
}

function connect({ kept, delaunay, systemCount }: ConnectParams): Edge[] {
	const parent = new Int32Array(systemCount)
	for (let i = 0; i < systemCount; i++) parent[i] = i
	const find = ({ node }: { node: number }): number => {
		let root = node
		while (parent[root] !== root) root = parent[root]!
		let cur = node
		while (parent[cur] !== root) {
			const up = parent[cur]!
			parent[cur] = root
			cur = up
		}
		return root
	}
	for (const e of kept) parent[find({ node: e.a })] = find({ node: e.b })
	const result = [...kept]
	for (const e of [...delaunay].sort((x, y) => x.length - y.length)) {
		const ra = find({ node: e.a })
		const rb = find({ node: e.b })
		if (ra === rb) continue
		parent[ra] = rb
		result.push(e)
	}
	return result
}

function build({
	config,
	positions,
	homes,
	rng,
	coreRadius,
}: HyperlaneParams): HyperlaneGraph {
	const systemCount = positions.x.length
	const delaunay = delaunayEdges({ positions }).filter(
		(e) => !crossesCore({ positions, edge: e, coreRadius }),
	)
	const capped = delaunay.filter(
		(e) => e.length <= config.maxHyperlaneDistance,
	)
	const neighborSets: number[][] = []
	for (let i = 0; i < systemCount; i++) neighborSets.push([])
	for (const e of capped) {
		neighborSets[e.a]!.push(e.b)
		neighborSets[e.b]!.push(e.a)
	}
	const partitionOf = buildPartitions({
		config,
		homes,
		neighbors: neighborSets,
		rng,
	})
	const selected = selectKeptEdges({
		config,
		edges: capped,
		partitionOf,
		homeCount: homes.length,
		rng,
	})
	const pruned = prune({ config, kept: selected, systemCount })
	const final = connect({ kept: pruned, delaunay, systemCount })
	const lanes = new Int32Array(final.length * 2)
	final.forEach((e, i) => {
		lanes[i * 2] = e.a
		lanes[i * 2 + 1] = e.b
	})
	const { laneAdjOffset, laneAdjList } = GALAXY_TOPOLOGY.buildLaneCSR({
		lanes,
		numSystems: systemCount,
	})
	return {
		lanes,
		laneCount: final.length,
		laneAdjOffset,
		laneAdjList,
		partitionOf,
	}
}

export const HYPERLANES = { build }
