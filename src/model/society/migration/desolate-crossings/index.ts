import { PriorityHeap } from "@/model/shared/min-heap"
import { UNITS } from "@/model/shared/units"
import type {
	BuildParams,
	Crossing,
	Gate,
	GateYearParams,
	RegionEdge,
} from "@/model/society/migration/desolate-crossings/types"
import { SEA_LINKS } from "@/model/society/migration/sea-links"

const gates: readonly Gate[] = [
	{ upToKm: 250, techLevel: 2 },
	{ upToKm: 500, techLevel: 6 },
	{ upToKm: Infinity, techLevel: 7 },
]

function gateYear({ widthKm, gateYears }: GateYearParams): number {
	return widthKm <= 100
		? -Infinity
		: gateYears[gates.findIndex((gate) => widthKm <= gate.upToKm)]
}

function build({
	provinces: p,
	mesh,
	isLand,
	planetRadiusKm,
	walk,
	originKm,
	homelandRadiusKm,
}: BuildParams): Crossing[][] {
	const distance = (edge: RegionEdge) =>
		UNITS.regionDistanceKm({ ...edge, r_xyz: mesh.r_xyz, planetRadiusKm })
	const shoreCells: number[][] = Array.from(
		{ length: p.count },
		(): number[] => [],
	)
	const desolateCell = Uint8Array.from(isLand, (land, r) =>
		land && p.regionProvince[r] >= 0 && p.desolate[p.regionProvince[r]] ? 1 : 0,
	)
	for (let r = 0; r < mesh.numRegions; r++) {
		const province = p.regionProvince[r]
		if (!isLand[r] || province < 0 || p.desolate[province]) continue
		for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++)
			if (desolateCell[mesh.adjList[j]]) {
				shoreCells[province].push(r)
				break
			}
	}
	return Array.from({ length: p.count }, (_, source) => {
		if (p.desolate[source]) return []
		const costs = new Float64Array(p.count).fill(Infinity)
		const near = new Float64Array(p.count)
		const heap = new PriorityHeap<number>()
		costs[source] = 0
		heap.push(0, source)
		while (heap.size) {
			const entry = heap.pop()!
			const from = entry.value
			if (entry.key !== costs[from]) continue
			if (from !== source && !p.desolate[from]) continue
			for (let j = walk.adjOffset[from]; j < walk.adjOffset[from + 1]; j++) {
				const to = walk.adjList[j]
				if (from === source && !p.desolate[to]) continue
				const km = Math.max(
					1,
					distance({ fromRegion: p.seeds[from], toRegion: p.seeds[to] }),
				)
				const next = entry.key + km
				if (next >= costs[to]) continue
				costs[to] = next
				near[to] =
					near[from] +
					(near[from] === entry.key && originKm[from] <= homelandRadiusKm
						? km
						: 0)
				heap.push(next, to)
			}
		}
		const pairs = new Map<number, Crossing>()
		for (let to = 0; to < p.count; to++)
			if (to !== source && !p.desolate[to] && Number.isFinite(costs[to]))
				pairs.set(to, {
					destination: to,
					widthKm: costs[to],
					nearKm: near[to],
					farKm: costs[to] - near[to],
				})
		if (!pairs.size || !shoreCells[source].length) return [...pairs.values()]
		const widths = new Float64Array(mesh.numRegions).fill(Infinity)
		const best = new Map<number, number>()
		const cells = new PriorityHeap<number>()
		for (const r of shoreCells[source])
			for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
				const q = mesh.adjList[j]
				if (!desolateCell[q]) continue
				const leg = distance({ fromRegion: r, toRegion: q })
				const km = SEA_LINKS.shoreDistance({ distanceKm: leg, firstLegKm: leg })
				if (km >= widths[q]) continue
				widths[q] = km
				cells.push(km, q)
			}
		while (cells.size) {
			const entry = cells.pop()!
			const r = entry.value
			if (entry.key !== widths[r]) continue
			for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
				const q = mesh.adjList[j]
				if (!isLand[q]) continue
				const province = p.regionProvince[q]
				if (province < 0) continue
				const km = distance({ fromRegion: r, toRegion: q })
				if (!desolateCell[q]) {
					if (!pairs.has(province)) continue
					const next = SEA_LINKS.shoreDistance({
						distanceKm: entry.key + km,
						firstLegKm: km,
					})
					if (next < (best.get(province) ?? Infinity)) best.set(province, next)
					continue
				}
				const next = entry.key + km
				if (next >= widths[q]) continue
				widths[q] = next
				cells.push(next, q)
			}
		}
		for (const [to, width] of best) pairs.get(to)!.widthKm = width
		return [...pairs.values()]
	})
}

export const DESOLATE_CROSSINGS = { build, gates, gateYear }
