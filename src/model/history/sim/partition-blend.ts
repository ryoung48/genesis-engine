const BLEED_PROBABILITY = 0.35
const BALANCE_THRESHOLD = 0.15
const MIN_BLEND_WEIGHT = 0.25
const MAX_BLEND_WEIGHT = 0.5

function hashEdge(a: number, b: number, seed: number): number {
	const lo = Math.min(a, b)
	const hi = Math.max(a, b)
	let h = ((((lo ^ seed) + hi) | 0) ^ 0x9e3779b9) >>> 0
	h ^= h >>> 16
	h = Math.imul(h, 0x45d9f3b) >>> 0
	h ^= h >>> 16
	h = Math.imul(h, 0x27d4eb2f) >>> 0
	h ^= h >>> 15
	return (h >>> 0) / 0xffffffff
}

export function computePartitionBorderBlend(params: {
	nodeCount: number
	adjOffset: Int32Array
	adjList: Int32Array
	assignment: Int32Array
	partitionSize: Int32Array
	seed: number
}): { blendSecondary: Int32Array; blendWeight: Float32Array } {
	const { nodeCount, adjOffset, adjList, assignment, partitionSize, seed } =
		params
	const blendSecondary = new Int32Array(nodeCount).fill(-1)
	const blendWeight = new Float32Array(nodeCount)

	for (let node = 0; node < nodeCount; node++) {
		const partition = assignment[node]
		if (partition < 0) continue
		for (let i = adjOffset[node]; i < adjOffset[node + 1]; i++) {
			const neighbor = adjList[i]
			// Adjacency is symmetric, so only walk each undirected pair once
			// (from the lower-indexed side) -- otherwise the 35% roll below
			// would effectively double on nodes with multiple cross-partition
			// neighbors, since both directed entries would roll independently.
			if (neighbor <= node) continue
			const neighborPartition = assignment[neighbor]
			if (neighborPartition < 0 || neighborPartition === partition) continue

			const sizeA = partitionSize[partition] ?? 0
			const sizeB = partitionSize[neighborPartition] ?? 0
			const maxSize = Math.max(sizeA, sizeB)
			const ratio = maxSize === 0 ? 0 : Math.abs(sizeA - sizeB) / maxSize
			if (ratio < BALANCE_THRESHOLD) continue

			const h = hashEdge(node, neighbor, seed)
			if (h >= BLEED_PROBABILITY) continue

			const nodeReceives = sizeA < sizeB
			const receiver = nodeReceives ? node : neighbor
			const source = nodeReceives ? neighborPartition : partition
			if (blendSecondary[receiver] >= 0) continue
			blendSecondary[receiver] = source
			blendWeight[receiver] =
				MIN_BLEND_WEIGHT +
				(h / BLEED_PROBABILITY) * (MAX_BLEND_WEIGHT - MIN_BLEND_WEIGHT)
		}
	}

	return { blendSecondary, blendWeight }
}
