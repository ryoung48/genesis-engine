import { GALAXY_TOPOLOGY } from "@/model/celestial/galaxy/topology"
import type { AppendParams, AppendResult, FixedSystem } from "@/model/starreach/generation/special/cluster/types"
import { TABLES } from "@/model/starreach/tables"

const DEGREES_PER_TURN = 360
const NO_PARTITION = -1

function append({ positions, graph, rng }: AppendParams): AppendResult {
	const table = TABLES.distantStars()
	const base = positions.x.length
	const count = table.cluster.length
	const x = new Float64Array(base + count)
	const y = new Float64Array(base + count)
	x.set(positions.x)
	y.set(positions.y)
	const index = new Map<string, number>()
	const fixed: FixedSystem[] = []
	table.cluster.forEach((row, offset) => {
		const system = base + offset
		const origin = row.parent === "" ? -1 : index.get(row.parent)!
		const span = row.maxAngle >= row.minAngle ? row.maxAngle - row.minAngle : row.maxAngle + DEGREES_PER_TURN - row.minAngle
		const angle = ((row.minAngle + rng.random() * span) * Math.PI) / (DEGREES_PER_TURN / 2)
		const distance = row.minDistance + rng.random() * (row.maxDistance - row.minDistance)
		x[system] = (origin < 0 ? 0 : x[origin]!) + distance * Math.cos(angle)
		y[system] = (origin < 0 ? 0 : y[origin]!) + distance * Math.sin(angle)
		index.set(row.target, system)
		fixed.push({ system, template: row.template })
	})
	const lanes = new Int32Array(graph.laneCount * 2 + table.links.length * 2)
	lanes.set(graph.lanes.subarray(0, graph.laneCount * 2))
	table.links.forEach((link, offset) => {
		lanes[(graph.laneCount + offset) * 2] = index.get(link.a)!
		lanes[(graph.laneCount + offset) * 2 + 1] = index.get(link.b)!
	})
	const { laneAdjOffset, laneAdjList } = GALAXY_TOPOLOGY.buildLaneCSR({ lanes, numSystems: base + count })
	const partitionOf = new Int32Array(base + count).fill(NO_PARTITION)
	partitionOf.set(graph.partitionOf)
	return {
		positions: { x, y },
		graph: { lanes, laneCount: graph.laneCount + table.links.length, laneAdjOffset, laneAdjList, partitionOf },
		fixed,
	}
}

export const LCLUSTER_LAYOUT = { append }
