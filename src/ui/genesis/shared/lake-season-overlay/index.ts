import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	LakeCellsParams,
	LakeRing,
	LakeSeasonShores,
	PoolCellsParams,
	RingedLake,
	ShoreNormalsParams,
} from "@/ui/genesis/shared/lake-season-overlay/types"

// The mask value that makes the terrain shaders draw a sand ring
export const LAKE_SHORE_MASK = 3

// Ring widths as a share of the mean region spacing, and of the lake's own widest half-width so a small lake keeps some
// water in the middle
const RINGS: Record<"seasonal" | "drying", LakeRing> = {
	seasonal: { ofSpacing: 0.3, ofLake: 0.5 },
	drying: { ofSpacing: 0.42, ofLake: 0.7 },
}
// A drying lake keeps water only in regions more than this share of the way in from its shore
const POOL_DEPTH_SHARE = 0.5

const shoresByWorld = new WeakMap<SerializedGenesisWorld, LakeSeasonShores>()

function lakeCells({ world, start, seen }: LakeCellsParams): number[] {
	const { mesh, rivers } = world
	const cells = [start]
	seen[start] = 1
	for (let i = 0; i < cells.length; i++) {
		const r = cells[i]
		for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
			const nb = mesh.adjList[j]
			if (seen[nb] || rivers.lakeSeason[nb] === 0) continue
			seen[nb] = 1
			cells.push(nb)
		}
	}
	return cells
}

function poolCells({ world, cells }: PoolCellsParams): number[] {
	const { mesh, rivers } = world
	const steps = new Map<number, number>()
	const queue: number[] = []
	for (const r of cells)
		for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++)
			if (rivers.lakeSeason[mesh.adjList[j]] === 0) {
				steps.set(r, 1)
				queue.push(r)
				break
			}
	let deepest = 1
	for (let i = 0; i < queue.length; i++) {
		const r = queue[i]
		const step = steps.get(r) as number
		deepest = Math.max(deepest, step)
		for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
			const nb = mesh.adjList[j]
			if (rivers.lakeSeason[nb] === 0 || steps.has(nb)) continue
			steps.set(nb, step + 1)
			queue.push(nb)
		}
	}
	return cells.filter(
		(r) => (steps.get(r) as number) > deepest * POOL_DEPTH_SHARE,
	)
}

function shoreNormals({
	world,
	isWater,
}: ShoreNormalsParams): Map<number, number[]> {
	const { numSides, halfedges, s_begin_r, s_inner_t, s_outer_t, r_xyz, t_xyz } =
		world.mesh
	const normals = new Map<number, number[]>()
	for (let side = 0; side < numSides; side++) {
		const region = s_begin_r[side]
		const opposite = halfedges[side]
		if (!isWater[region] || opposite < 0 || isWater[s_begin_r[opposite]])
			continue
		const a = s_inner_t[side] * 3
		const b = s_outer_t[side] * 3
		if (a < 0 || b < 0) continue
		const x = t_xyz[a + 1] * t_xyz[b + 2] - t_xyz[a + 2] * t_xyz[b + 1]
		const y = t_xyz[a + 2] * t_xyz[b] - t_xyz[a] * t_xyz[b + 2]
		const z = t_xyz[a] * t_xyz[b + 1] - t_xyz[a + 1] * t_xyz[b]
		const inward =
			x * r_xyz[region * 3] +
			y * r_xyz[region * 3 + 1] +
			z * r_xyz[region * 3 + 2]
		const length = Math.hypot(x, y, z) * (inward < 0 ? -1 : 1)
		if (length === 0) continue
		const list = normals.get(region) ?? []
		list.push(x / length, y / length, z / length)
		normals.set(region, list)
	}
	return normals
}

export function computeLakeSeasonShores(
	world: SerializedGenesisWorld,
): LakeSeasonShores {
	const cached = shoresByWorld.get(world)
	if (cached) return cached
	const { mesh, rivers } = world
	const N = mesh.numRegions
	const isWater = new Uint8Array(N)
	const isBed = new Uint8Array(N)
	const seen = new Uint8Array(N)
	const lakes: RingedLake[] = []
	for (let start = 0; start < N; start++) {
		const season = LAKE_SEASON.of(rivers.lakeSeason[start])
		if (seen[start] || (season !== "seasonal" && season !== "drying")) continue
		const cells = lakeCells({ world, start, seen })
		const water = season === "drying" ? poolCells({ world, cells }) : cells
		for (const r of cells) isBed[r] = 1
		for (const r of water) {
			isBed[r] = 0
			isWater[r] = 1
		}
		lakes.push({ water, ring: RINGS[season] })
	}

	const normals = shoreNormals({ world, isWater })
	const spacing = Math.sqrt((4 * Math.PI) / N)
	const ringWidth = new Float32Array(N)
	for (const { water, ring } of lakes) {
		let halfWidth = 0
		for (const r of water) {
			const list = normals.get(r) ?? []
			let toShore = spacing
			for (let i = 0; i < list.length; i += 3)
				toShore = Math.min(
					toShore,
					list[i] * mesh.r_xyz[r * 3] +
						list[i + 1] * mesh.r_xyz[r * 3 + 1] +
						list[i + 2] * mesh.r_xyz[r * 3 + 2],
				)
			halfWidth = Math.max(halfWidth, toShore)
		}
		const width = Math.min(ring.ofSpacing * spacing, ring.ofLake * halfWidth)
		for (const r of water) ringWidth[r] = width
	}
	const shores = { isBed, normals, ringWidth }
	shoresByWorld.set(world, shores)
	return shores
}

export function computeLakeSeasonOverlay(
	world: SerializedGenesisWorld,
): Float32Array | null {
	const { normals } = computeLakeSeasonShores(world)
	if (normals.size === 0) return null
	const overlay = new Float32Array(world.mesh.numRegions * 4)
	for (const r of normals.keys()) overlay[r * 4 + 3] = LAKE_SHORE_MASK
	return overlay
}
