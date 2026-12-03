import type {
	AnchoredRootsParams,
	GrowSpanningTreeParams,
} from "@/model/shared/spanning-tree/types"

function grow({
	flatPoints,
	roots,
}: GrowSpanningTreeParams): Array<[number, number]> {
	const count = roots.length
	const best = new Float64Array(count).fill(Infinity)
	const parent = new Int32Array(count).fill(-1)
	const connected = new Uint8Array(count)
	const edges: Array<[number, number]> = []
	const attach = (node: number) => {
		connected[node] = 1
		const x = flatPoints[2 * node]
		const y = flatPoints[2 * node + 1]
		for (let other = 0; other < count; other++) {
			if (connected[other]) continue
			const dx = flatPoints[2 * other] - x
			const dy = flatPoints[2 * other + 1] - y
			const squared = dx * dx + dy * dy
			if (squared < best[other]) {
				best[other] = squared
				parent[other] = node
			}
		}
	}
	for (let node = 0; node < count; node++) if (roots[node]) attach(node)
	for (
		let step = connected.reduce((n, flag) => n + flag, 0);
		step < count;
		step++
	) {
		let next = -1
		for (let node = 0; node < count; node++)
			if (!connected[node] && (next < 0 || best[node] < best[next])) next = node
		edges.push([parent[next], next])
		attach(next)
	}
	return edges
}

function anchoredRoots({ flags, weights }: AnchoredRootsParams): Uint8Array {
	if (flags.some(Boolean)) return flags
	const roots = new Uint8Array(flags.length)
	let largest = 0
	for (let i = 1; i < flags.length; i++)
		if (weights[i] > weights[largest]) largest = i
	roots[largest] = 1
	return roots
}

export const SPANNING_TREE = { grow, anchoredRoots }
