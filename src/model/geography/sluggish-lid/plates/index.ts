import { SWELLS } from "@/model/geography/lid/swells"
import type {
	BuildPlatesParams,
	JoinParams,
	SluggishPlates,
} from "@/model/geography/sluggish-lid/plates/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { SPREAD } from "@/model/shared/spread"

const P = SLUGGISH_CONFIG.plates

function halves({ mesh, edges }: BuildPlatesParams): Int32Array {
	const n = mesh.numRegions
	const half = new Int32Array(n).fill(-1)
	const nearest = new Float32Array(n).fill(P.stripKm)
	edges.forEach(({ track, alongKm, acrossKm }, i) => {
		for (let r = 0; r < n; r++) {
			const across = Math.abs(acrossKm[r])
			if (across >= nearest[r]) continue
			if (alongKm[r] < 0 || alongKm[r] > track.lengthKm) continue
			nearest[r] = across
			half[r] = 2 * i + (acrossKm[r] > 0 ? 1 : 0)
		}
	})
	SPREAD.km({
		mesh,
		radiusKm: 1,
		dist: Float64Array.from(half, (id) => (id < 0 ? Infinity : 0)),
		maxKm: Infinity,
		canEnter: () => true,
		onReach: ({ from, to }) => {
			half[to] = half[from]
		},
	})
	return half
}

function join({ mesh, half, lines }: JoinParams): number[] {
	const count = 2 * lines
	const plateOf = Array.from({ length: count }, (_, id) => id)
	const shared = new Float64Array(count * count)
	for (let r = 0; r < mesh.numRegions; r++)
		for (let k = mesh.adjOffset[r]; k < mesh.adjOffset[r + 1]; k++)
			shared[count * half[r] + half[mesh.adjList[k]]]++
	const parted = (a: number, b: number) =>
		plateOf.some((plate, id) => plate === a && plateOf[id ^ 1] === b)
	for (let left = count; left > lines + P.spare; left--) {
		const between = new Map<string, number>()
		let best: [number, number] | null = null
		let most = 0
		for (let a = 0; a < count; a++)
			for (let b = 0; b < count; b++) {
				const [from, to] = [plateOf[a], plateOf[b]]
				if (from >= to || parted(from, to)) continue
				const key = `${from}:${to}`
				const length = (between.get(key) ?? 0) + shared[count * a + b]
				between.set(key, length)
				if (length <= most) continue
				most = length
				best = [from, to]
			}
		if (!best) break
		const [kept, gone] = best
		for (let id = 0; id < count; id++)
			if (plateOf[id] === gone) plateOf[id] = kept
	}
	return plateOf
}

function build(params: BuildPlatesParams): SluggishPlates {
	const { mesh, edges, inlandKm } = params
	const n = mesh.numRegions
	const edgeKm = new Float64Array(n).fill(Infinity)
	if (edges.length === 0)
		return { plates: [], plateOf: new Int32Array(n).fill(-1), edgeKm }
	const half = halves(params)
	const joined = join({ mesh, half, lines: edges.length })
	const ids = [...new Set(half.map((id) => joined[id]))].sort((a, b) => a - b)
	const plateOf = half.map((id) => ids.indexOf(joined[id]))
	const area = new Float64Array(ids.length)
	const land = new Float64Array(ids.length)
	for (let r = 0; r < n; r++) {
		area[plateOf[r]] += mesh.regionArea[r]
		if (inlandKm[r] > 0) land[plateOf[r]] += mesh.regionArea[r]
		for (let k = mesh.adjOffset[r]; k < mesh.adjOffset[r + 1]; k++)
			if (plateOf[mesh.adjList[k]] !== plateOf[r]) edgeKm[r] = 0
	}
	SPREAD.km({
		mesh,
		radiusKm: SWELLS.earthKm,
		dist: edgeKm,
		maxKm: P.edgeReachKm,
		canEnter: () => true,
		onReach: () => undefined,
	})
	const plateIds = ids.map((_, i) => i)
	return {
		plates: SYNTHETIC_PLATES.buildSyntheticPlates({
			plateIds,
			plateIsOcean: new Set(
				plateIds.filter((i) => land[i] < P.oceanBelow * area[i]),
			),
		}),
		plateOf,
		edgeKm,
	}
}

export const SLUGGISH_PLATES = { build }
