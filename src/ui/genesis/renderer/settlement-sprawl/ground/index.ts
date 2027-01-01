import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment } from "@/ui/components/tokens"
import { strandsOf } from "@/ui/genesis/renderer/overlay-builders/rivers"
import type {
	DrawnParams,
	RiverFinder,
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

/** Positive where three directions follow one another anticlockwise. */
function volume([a, b, c]: readonly [Vec3, Vec3, Vec3]): number {
	return (
		(a[1] * b[2] - a[2] * b[1]) * c[0] +
		(a[2] * b[0] - a[0] * b[2]) * c[1] +
		(a[0] * b[1] - a[1] * b[0]) * c[2]
	)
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

/** Finds the stretches of river around a place. */
function rivers(ground: SprawlGround): RiverFinder {
	const water = waterOf(ground)
	return ({ at, reach }) => {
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
}

/** Regions that a river runs through. */
function riverRegions({ world, rivers }: SprawlGround): ReadonlySet<number> {
	if (!rivers) return new Set()
	return new Set(
		strandsOf({ rivers, world }).flatMap(({ regions }) => [...regions]),
	)
}

function indexOf({ mesh }: SprawlGround["world"]) {
	const index = indexes.get(mesh.r_xyz) ?? MESH.buildRegionSpatialIndex(mesh)
	indexes.set(mesh.r_xyz, index)
	return index
}

/** Looks up the region under any spot. */
function regions({ world }: SprawlGround): (at: Vec3) => number {
	const index = indexOf(world)
	return (at) => {
		const { lonDeg, latDeg } = VEC3.lonLatDeg(at)
		return index.nearest(lonDeg, latDeg)
	}
}

/** Gathers the land and water around one town at a time, so that asking about each spot in it is quick. */
function surveyor(ground: SprawlGround): Surveyor {
	const { mesh, isLand, elevation } = ground.world
	const { r_xyz, adjOffset, adjList } = mesh
	const regionAt = regions(ground)
	const riversNear = rivers(ground)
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

	/** Corners of a region as the map draws it, which are the middles of the triangles around it. Each lies between a neighbour and the one before. */
	const outlines = new Map<number, Vec3[]>()
	function outlineOf(region: number): Vec3[] {
		const known = outlines.get(region)
		if (known) return known
		const around = [
			...adjList.subarray(adjOffset[region], adjOffset[region + 1]),
		]
		const corners = around.map((near, i) => {
			const last = around.at(i - 1)!
			return ([0, 1, 2] as const).map(
				(axis) =>
					r_xyz[3 * region + axis] +
					r_xyz[3 * near + axis] +
					r_xyz[3 * last + axis],
			) as Vec3
		})
		outlines.set(region, corners)
		return corners
	}

	/** Whether a spot is on the fan of triangles that the map draws for a region. */
	function drawnOn({ region, at }: DrawnParams): boolean {
		const corners = outlineOf(region)
		const middle: Vec3 = [
			r_xyz[3 * region],
			r_xyz[3 * region + 1],
			r_xyz[3 * region + 2],
		]
		return corners.some((from, i) => {
			const to = corners[(i + 1) % corners.length]
			const a = volume([middle, from, at])
			const b = volume([from, to, at])
			const c = volume([to, middle, at])
			return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)
		})
	}

	/** The region drawn under a spot, which is not always the one whose middle is nearest. */
	function regionDrawn(params: WalkParams): number {
		const { at } = params
		const nearest = regionUnder(params)
		if (drawnOn({ region: nearest, at })) return nearest
		for (let i = adjOffset[nearest]; i < adjOffset[nearest + 1]; i++)
			if (drawnOn({ region: adjList[i], at })) return adjList[i]
		return nearest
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

	return (around) => {
		let region = regionAt(around.at)
		const streams = riversNear(around)
		return {
			dry: !streams.length && allLand({ ...around, start: region }),
			heightAt: (at) => {
				region = regionDrawn({ at, start: region })
				if (!isLand[region]) return null
				for (const stretch of streams)
					if (distanceToStretch({ at, stretch }) < stretch.half) return null
				return elevation[region]
			},
		}
	}
}

export const SPRAWL_GROUND = { surveyor, rivers, regions, riverRegions }
