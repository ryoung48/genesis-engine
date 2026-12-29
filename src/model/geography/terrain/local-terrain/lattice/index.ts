import type {
	AlongParams,
	FaceWeightParams,
	GridBounds,
	GridJitter,
	GridMetric,
	GridParams,
	GridPointsParams,
	LatticePlace,
	LatticeSpec,
	PlaceParams,
	PointParams,
	ScatterParams,
	WritePointParams,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"

const TILE = 512
const FACE_COUNT = 6
// 0.2 km between points on any world, so valleys are cut at the same true size
const TILE_KM = 104
const MIN_TILES = 4
const BOUNDS_MARGIN = 1.25
const SCATTER = 0.9
const CHANNEL = { x: 21, y: 22 } as const

const FACES: readonly { out: Vec3; right: Vec3; up: Vec3 }[] = [
	{ out: [1, 0, 0], right: [0, 1, 0], up: [0, 0, 1] },
	{ out: [0, 1, 0], right: [-1, 0, 0], up: [0, 0, 1] },
	{ out: [-1, 0, 0], right: [0, -1, 0], up: [0, 0, 1] },
	{ out: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1] },
	{ out: [0, 0, 1], right: [0, 1, 0], up: [-1, 0, 0] },
	{ out: [0, 0, -1], right: [0, 1, 0], up: [1, 0, 0] },
]

const specOf = (radiusKm: number): LatticeSpec => ({
	radiusKm,
	tiles: Math.max(MIN_TILES, Math.round((radiusKm * Math.PI) / 2 / TILE_KM)),
})

const along = ({ point, axis }: AlongParams) =>
	point[0] * axis[0] + point[1] * axis[1] + point[2] * axis[2]

// Equal angles rather than equal steps on the cube keep the spacing within 30% across a face
function writePoint({ spec, place, out, at }: WritePointParams): void {
	const span = spec.tiles * TILE
	const u = Math.tan((Math.PI / 4) * ((2 * place.i) / span - 1))
	const v = Math.tan((Math.PI / 4) * ((2 * place.j) / span - 1))
	const { out: outward, right, up } = FACES[place.face]
	const scale = 1 / Math.sqrt(1 + u * u + v * v)
	for (let axis = 0; axis < 3; axis++)
		out[at + axis] = (outward[axis] + u * right[axis] + v * up[axis]) * scale
}

function pointAt({ spec, place }: PointParams): Vec3 {
	const point: Vec3 = [0, 0, 0]
	writePoint({ spec, place, out: point, at: 0 })
	return point
}

function faceOf(point: ArrayLike<number>): number {
	let face = 0
	for (let other = 1; other < FACE_COUNT; other++)
		if (
			along({ point, axis: FACES[other].out }) >
			along({ point, axis: FACES[face].out })
		)
			face = other
	return face
}

function placeOn({ spec, point, face }: PlaceParams): LatticePlace {
	const { out, right, up } = FACES[face]
	const depth = along({ point, axis: out })
	const span = spec.tiles * TILE
	const step = (tangent: number) =>
		((Math.atan(tangent) * 4) / Math.PI + 1) * 0.5 * span
	return {
		face,
		i: step(along({ point, axis: right }) / depth),
		j: step(along({ point, axis: up }) / depth),
	}
}

function pointsOf({ spec, grid, jitter }: GridPointsParams): Float64Array {
	const out = new Float64Array(3 * grid.columns * grid.rows)
	const place = { face: grid.face, i: 0, j: 0 }
	for (let y = 0; y < grid.rows; y++)
		for (let x = 0; x < grid.columns; x++) {
			const cell = y * grid.columns + x
			place.i = grid.i + (x + (jitter ? jitter.x[cell] : 0)) * grid.stride
			place.j = grid.j + (y + (jitter ? jitter.y[cell] : 0)) * grid.stride
			writePoint({ spec, place, out, at: 3 * cell })
		}
	return out
}

// One flat approximation for a whole window: its spacing and skew where it is centred
function metricOf({ spec, grid }: GridParams): GridMetric {
	const i = grid.i + ((grid.columns - 1) * grid.stride) / 2
	const j = grid.j + ((grid.rows - 1) * grid.stride) / 2
	const reach = 32
	const [west, east, south, north] = [
		{ i: i - reach, j },
		{ i: i + reach, j },
		{ i, j: j - reach },
		{ i, j: j + reach },
	].map((place) => pointAt({ spec, place: { face: grid.face, ...place } }))
	const scale = (spec.radiusKm * grid.stride) / (2 * reach)
	const right = east.map((value, axis) => (value - west[axis]) * scale) as Vec3
	const up = north.map((value, axis) => (value - south[axis]) * scale) as Vec3
	const xx = Math.sqrt(VEC3.dot({ a: right, b: right }))
	const xy = VEC3.dot({ a: right, b: up }) / xx
	const yy = Math.sqrt(VEC3.dot({ a: up, b: up }) - xy * xy)
	const cellKm2 = xx * yy
	return { xx, xy, yy, cellKm2, spacingKm: Math.sqrt(cellKm2) }
}

function boundsOf({ spec, grid }: GridParams): GridBounds {
	const right = grid.i + (grid.columns - 1) * grid.stride
	const top = grid.j + (grid.rows - 1) * grid.stride
	const at = (place: Omit<LatticePlace, "face">) =>
		pointAt({ spec, place: { face: grid.face, ...place } })
	const center = at({ i: (grid.i + right) / 2, j: (grid.j + top) / 2 })
	const reach = Math.max(
		...[
			at(grid),
			at({ i: right, j: grid.j }),
			at({ i: grid.i, j: top }),
			at({ i: right, j: top }),
		].map((corner) =>
			Math.hypot(
				corner[0] - center[0],
				corner[1] - center[1],
				corner[2] - center[2],
			),
		),
	)
	return { center, reach: reach * BOUNDS_MARGIN }
}

const ease = (t: number) =>
	t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10)

// How much each face has to say about a point: one face alone inside it, a fade where faces meet
function writeFaceWeights({
	spec,
	fade,
	point,
	weights,
}: FaceWeightParams): void {
	const width = (2 * fade) / (spec.tiles * TILE)
	let total = 0
	for (let face = 0; face < FACE_COUNT; face++) {
		const { out, right, up } = FACES[face]
		const depth = along({ point, axis: out })
		weights[face] = 0
		if (depth <= 0) continue
		const off =
			(Math.max(
				Math.abs(Math.atan(along({ point, axis: right }) / depth)),
				Math.abs(Math.atan(along({ point, axis: up }) / depth)),
			) *
				4) /
			Math.PI
		weights[face] = ease((1 + width - off) / (2 * width))
		total += weights[face]
	}
	for (let face = 0; face < FACE_COUNT; face++) weights[face] /= total
}

// Moves each point of a grid off it by up to half of SCATTER, or valleys and streams would run along its lines. A
// point moves the same way in every window with this spacing
function scatter({ seed, grid }: ScatterParams): GridJitter {
	const { columns, rows, stride } = grid
	const jitter: GridJitter = {
		x: new Float32Array(columns * rows),
		y: new Float32Array(columns * rows),
	}
	for (let y = 0; y < rows; y++) {
		const own = seed ^ Math.imul(grid.j + y * stride + 77, 0xc2b2ae35)
		for (let x = 0; x < columns; x++) {
			const salt = (grid.i + x * stride) * 64 + grid.face * 8 + stride
			const off = (channel: number) =>
				SCATTER * (HASH.unit({ seed: own, channel, salt }) - 0.5)
			jitter.x[y * columns + x] = off(CHANNEL.x)
			jitter.y[y * columns + x] = off(CHANNEL.y)
		}
	}
	return jitter
}

export const LATTICE = {
	tile: TILE,
	faceCount: FACE_COUNT,
	specOf,
	pointAt,
	faceOf,
	placeOn,
	pointsOf,
	metricOf,
	boundsOf,
	writeFaceWeights,
	ease,
	scatter,
}
