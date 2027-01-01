import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment } from "@/ui/components/tokens"
import { strandsOf } from "@/ui/genesis/renderer/overlay-builders/rivers"
import type {
	SprawlGround,
	StretchDistanceParams,
	SurroundingsParams,
	Surveyor,
	WalkParams,
	WaterStretch,
} from "@/ui/genesis/renderer/settlement-sprawl/ground/types"

/** Cell of the grid that finds river water near a town, in radians. */
const RIVER_CELL = 0.01
/** Streams count as at least this wide, so that no wall steps over one unseen. */
const NARROWEST = 0.22 * uiParchment.sprawl.house

const indexes = new WeakMap<
	Float32Array,
	ReturnType<typeof MESH.buildRegionSpatialIndex>
>()
const waters = new WeakMap<object, Map<string, WaterStretch[]>>()

function cellOf(at: Vec3): [number, number, number] {
	return [
		Math.floor(at[0] / RIVER_CELL),
		Math.floor(at[1] / RIVER_CELL),
		Math.floor(at[2] / RIVER_CELL),
	]
}

/** Stretches of river by grid cell, each filed under both of its ends. */
function waterOf({ world, rivers }: SprawlGround): Map<string, WaterStretch[]> {
	if (!rivers) return new Map()
	const known = waters.get(rivers.lines)
	if (known) return known
	const cells = new Map<string, WaterStretch[]>()
	for (const { points, halfWidths } of strandsOf({ rivers, world }))
		for (let i = 1; i < points.length; i++) {
			const stretch = {
				from: points[i - 1],
				to: points[i],
				half: Math.max(halfWidths[i - 1], halfWidths[i], NARROWEST),
			}
			for (const key of new Set([
				cellOf(stretch.from).join(),
				cellOf(stretch.to).join(),
			])) {
				const cell = cells.get(key) ?? []
				cell.push(stretch)
				cells.set(key, cell)
			}
		}
	waters.set(rivers.lines, cells)
	return cells
}

/** Runs for every spot a town asks about, so it makes no arrays. */
function distanceToStretch({ at, stretch }: StretchDistanceParams): number {
	const { from, to } = stretch
	const alongX = to[0] - from[0]
	const alongY = to[1] - from[1]
	const alongZ = to[2] - from[2]
	const offX = at[0] - from[0]
	const offY = at[1] - from[1]
	const offZ = at[2] - from[2]
	const length = alongX * alongX + alongY * alongY + alongZ * alongZ
	const dot = offX * alongX + offY * alongY + offZ * alongZ
	const share = length ? Math.min(1, Math.max(0, dot / length)) : 0
	const x = offX - share * alongX
	const y = offY - share * alongY
	const z = offZ - share * alongZ
	return Math.sqrt(x * x + y * y + z * z)
}

/** Gathers the land and water around one town at a time, so that asking about each spot in it is quick. */
function surveyor(ground: SprawlGround): Surveyor {
	const { mesh, isLand, elevation } = ground.world
	const { r_xyz, adjOffset, adjList } = mesh
	const index = indexes.get(r_xyz) ?? MESH.buildRegionSpatialIndex(mesh)
	indexes.set(r_xyz, index)
	const water = waterOf(ground)
	const distance = (region: number, at: Vec3) =>
		Math.hypot(
			r_xyz[3 * region] - at[0],
			r_xyz[3 * region + 1] - at[1],
			r_xyz[3 * region + 2] - at[2],
		)

	/** Walks from a region to whichever neighbour is nearer until none is, which ends at the region under the spot. */
	function regionUnder({ at, start }: WalkParams): number {
		let region = start
		let least = distance(region, at)
		for (let from = -1; from !== region; ) {
			from = region
			for (let i = adjOffset[from]; i < adjOffset[from + 1]; i++) {
				const away = distance(adjList[i], at)
				if (away >= least) continue
				least = away
				region = adjList[i]
			}
		}
		return region
	}

	function allLand({ at, reach, start }: WalkParams & SurroundingsParams) {
		const seen = new Set([start])
		for (const region of seen) {
			if (!isLand[region]) return false
			if (distance(region, at) > reach) continue
			for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++)
				seen.add(adjList[i])
		}
		return true
	}

	function riversNear({ at, reach }: SurroundingsParams): WaterStretch[] {
		if (!water.size) return []
		const [x, y, z] = cellOf(at)
		const cells = Math.ceil(reach / RIVER_CELL)
		const found = new Set<WaterStretch>()
		for (let dx = -cells; dx <= cells; dx++)
			for (let dy = -cells; dy <= cells; dy++)
				for (let dz = -cells; dz <= cells; dz++)
					for (const stretch of water.get([x + dx, y + dy, z + dz].join()) ??
						[])
						if (distanceToStretch({ at, stretch }) < stretch.half + reach)
							found.add(stretch)
		return [...found]
	}

	return (around) => {
		const { lonDeg, latDeg } = VEC3.lonLatDeg(around.at)
		let region = index.nearest(lonDeg, latDeg)
		const rivers = riversNear(around)
		return {
			dry: !rivers.length && allLand({ ...around, start: region }),
			heightAt: (at) => {
				region = regionUnder({ at, start: region })
				if (!isLand[region]) return null
				for (const stretch of rivers)
					if (distanceToStretch({ at, stretch }) < stretch.half) return null
				return elevation[region]
			},
		}
	}
}

export const SPRAWL_GROUND = { surveyor }
