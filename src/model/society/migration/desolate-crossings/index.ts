import { PriorityHeap } from "@/model/shared/min-heap"
import { PARALLEL } from "@/model/shared/parallel"
import { UNITS } from "@/model/shared/units"
import type {
	BuildParams,
	Crossing,
	CrossingsKernelParams,
	Gate,
	GateYearParams,
	RegionEdge,
} from "@/model/society/migration/desolate-crossings/types"
import { SEA_LINKS } from "@/model/society/migration/sea-links"

const gates: readonly Gate[] = [
	{ upToKm: 250, leaderLevel: 2 },
	{ upToKm: 500, leaderLevel: 6 },
	{ upToKm: Infinity, leaderLevel: 7 },
]

const RECORD_FIELDS = 4
// A first guess at buffer size; a world that needs more runs a second time.
const EXPECTED_CROSSINGS_PER_SOURCE = 128

function gateYear({ widthKm, gateYears }: GateYearParams): number {
	return widthKm <= 100
		? -Infinity
		: gateYears[gates.findIndex((gate) => widthKm <= gate.upToKm)]
}

// Every crossing that starts at each source in the range. Pool workers can only
// answer through shared arrays, so records are appended to `records` and each
// source keeps its first record and count; `used` counts every record wanted,
// including any that did not fit.
function crossingsKernel({
	start,
	end,
	sources,
	seeds,
	desolate,
	regionProvince,
	walkOffset,
	walkList,
	meshOffset,
	meshList,
	r_xyz,
	isLand,
	desolateCell,
	shoreOffset,
	shoreList,
	originKm,
	planetRadiusKm,
	homelandRadiusKm,
	records,
	first,
	found,
	used,
}: CrossingsKernelParams): void {
	const count = desolate.length
	const distance = (edge: RegionEdge) =>
		UNITS.regionDistanceKm({ ...edge, r_xyz, planetRadiusKm })
	const widths = new Float64Array(isLand.length).fill(Infinity)
	const widened: number[] = []
	const crossingsFrom = (source: number): Crossing[] => {
		const costs = new Float64Array(count).fill(Infinity)
		const near = new Float64Array(count)
		const heap = new PriorityHeap<number>()
		costs[source] = 0
		heap.push(0, source)
		while (heap.size) {
			const entry = heap.pop()!
			const from = entry.value
			if (entry.key !== costs[from]) continue
			if (from !== source && !desolate[from]) continue
			for (let j = walkOffset[from]; j < walkOffset[from + 1]; j++) {
				const to = walkList[j]
				if (from === source && !desolate[to]) continue
				const km = Math.max(
					1,
					distance({ fromRegion: seeds[from], toRegion: seeds[to] }),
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
		for (let to = 0; to < count; to++)
			if (to !== source && !desolate[to] && Number.isFinite(costs[to]))
				pairs.set(to, {
					destination: to,
					widthKm: costs[to],
					nearKm: near[to],
					farKm: costs[to] - near[to],
				})
		const shores = shoreList.subarray(
			shoreOffset[source],
			shoreOffset[source + 1],
		)
		if (!pairs.size || !shores.length) return [...pairs.values()]
		for (const r of widened) widths[r] = Infinity
		widened.length = 0
		const best = new Map<number, number>()
		const cells = new PriorityHeap<number>()
		for (const r of shores)
			for (let j = meshOffset[r]; j < meshOffset[r + 1]; j++) {
				const q = meshList[j]
				if (!desolateCell[q]) continue
				const leg = distance({ fromRegion: r, toRegion: q })
				const km = SEA_LINKS.shoreDistance({ distanceKm: leg, firstLegKm: leg })
				if (km >= widths[q]) continue
				widths[q] = km
				widened.push(q)
				cells.push(km, q)
			}
		while (cells.size) {
			const entry = cells.pop()!
			const r = entry.value
			if (entry.key !== widths[r]) continue
			for (let j = meshOffset[r]; j < meshOffset[r + 1]; j++) {
				const q = meshList[j]
				if (!isLand[q]) continue
				const province = regionProvince[q]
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
				widened.push(q)
				cells.push(next, q)
			}
		}
		for (const [to, width] of best) pairs.get(to)!.widthKm = width
		return [...pairs.values()]
	}
	for (let i = start; i < end; i++) {
		const crossings = crossingsFrom(sources[i])
		const at = Atomics.add(used, 0, crossings.length)
		first[i] = at
		found[i] = crossings.length
		if ((at + crossings.length) * RECORD_FIELDS > records.length) continue
		for (const [j, crossing] of crossings.entries())
			records.set(
				[
					crossing.destination,
					crossing.widthKm,
					crossing.nearKm,
					crossing.farKm,
				],
				(at + j) * RECORD_FIELDS,
			)
	}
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
	const shoreOffset = new Int32Array(p.count + 1)
	for (let i = 0; i < p.count; i++)
		shoreOffset[i + 1] = shoreOffset[i] + shoreCells[i].length
	const touching: number[] = []
	for (let source = 0; source < p.count; source++)
		if (
			!p.desolate[source] &&
			walk.adjList
				.subarray(walk.adjOffset[source], walk.adjOffset[source + 1])
				.some((neighbor) => p.desolate[neighbor])
		)
			touching.push(source)
	const links: Crossing[][] = Array.from(
		{ length: p.count },
		(): Crossing[] => [],
	)
	if (!touching.length) return links
	const sources = PARALLEL.shared(Int32Array.from(touching))
	const input = {
		sources,
		seeds: PARALLEL.shared(p.seeds),
		desolate: PARALLEL.shared(p.desolate),
		regionProvince: PARALLEL.shared(p.regionProvince),
		walkOffset: PARALLEL.shared(walk.adjOffset),
		walkList: PARALLEL.shared(walk.adjList),
		meshOffset: PARALLEL.shared(mesh.adjOffset),
		meshList: PARALLEL.shared(mesh.adjList),
		r_xyz: PARALLEL.shared(mesh.r_xyz),
		isLand: PARALLEL.shared(isLand),
		desolateCell: PARALLEL.shared(desolateCell),
		shoreOffset: PARALLEL.shared(shoreOffset),
		shoreList: PARALLEL.shared(Int32Array.from(shoreCells.flat())),
		originKm: PARALLEL.shared(originKm),
		planetRadiusKm,
		homelandRadiusKm,
	}
	let capacity = sources.length * EXPECTED_CROSSINGS_PER_SOURCE
	for (;;) {
		const records = PARALLEL.shared(new Float64Array(capacity * RECORD_FIELDS))
		const first = PARALLEL.shared(new Int32Array(sources.length))
		const found = PARALLEL.shared(new Int32Array(sources.length))
		const used = PARALLEL.shared(new Int32Array(1))
		PARALLEL.mapItems({
			task: "desolateCrossings",
			kernel: crossingsKernel,
			count: sources.length,
			payload: { ...input, records, first, found, used },
		})
		if (used[0] > capacity) {
			capacity = used[0]
			continue
		}
		for (const [i, source] of sources.entries())
			links[source] = Array.from({ length: found[i] }, (_, j) => {
				const at = (first[i] + j) * RECORD_FIELDS
				return {
					destination: records[at],
					widthKm: records[at + 1],
					nearKm: records[at + 2],
					farKm: records[at + 3],
				}
			})
		return links
	}
}

export const DESOLATE_CROSSINGS = {
	build,
	gates,
	gateYear,
	crossingsKernel,
}
