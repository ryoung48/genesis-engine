import { Delaunay } from "d3-delaunay"
import type {
	ArmSampleParams,
	GridInsert,
	GridQuery,
	LinkedParams,
	MainComponentParams,
	EmptyCoreParams,
	Point,
	PlacementParams,
	ReattachParams,
	RelaxParams,
	RingSampleParams,
	SampleParams,
	SpatialGrid,
	SystemPositions,
} from "@/model/starreach/generation/placement/types"

const RADIAL_FALLOFF_EXPONENT = 0.6
const RING_STAR_FRACTION_WITH_ARMS = 0.5
const RING_SIGMA_DIVISOR = 8
const RING_TRUNCATION_SIGMAS = 3
const MAX_ATTEMPTS_PER_STAR = 2000
const LINK_DISTANCE_MARGIN = 0.8
const DUMMY_RING_RADIUS_FACTOR = 1.1
const VORONOI_BOUND_FACTOR = 1.25
const CORE_DUMMY_RING_FACTOR = 0.85
const CORE_RIM_STAR_FRACTION = 0.08

const DEG = Math.PI / 180

function gridKey({ grid, x, y }: { grid: SpatialGrid; x: number; y: number }) {
	const cx = Math.floor(x / grid.cellSize)
	const cy = Math.floor(y / grid.cellSize)
	return cx * 100003 + cy
}

function hasNeighborWithin({
	grid,
	x,
	y,
	minDist,
	xs,
	ys,
	ignore,
}: GridQuery): boolean {
	const cx = Math.floor(x / grid.cellSize)
	const cy = Math.floor(y / grid.cellSize)
	const sq = minDist * minDist
	for (let dx = -1; dx <= 1; dx++) {
		for (let dy = -1; dy <= 1; dy++) {
			const bucket = grid.cells.get((cx + dx) * 100003 + (cy + dy))
			if (!bucket) continue
			for (const i of bucket) {
				if (i === ignore) continue
				const ex = xs[i]! - x
				const ey = ys[i]! - y
				if (ex * ex + ey * ey < sq) return true
			}
		}
	}
	return false
}

function insertIntoGrid({ grid, index, x, y }: GridInsert) {
	const key = gridKey({ grid, x, y })
	const bucket = grid.cells.get(key)
	if (bucket) bucket.push(index)
	else grid.cells.set(key, [index])
}

function normal({ rng }: Pick<SampleParams, "rng">): number {
	const u = Math.max(rng.random(), 1e-12)
	const v = rng.random()
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function emptyCoreRadius({ config }: Pick<EmptyCoreParams, "config">): number {
	if (config.shape.numStarsCorePerc > 0) return 0
	return config.shape.coreRadiusPerc * config.radius
}

function inEmptyCore({ config, x, y }: EmptyCoreParams): boolean {
	return Math.hypot(x, y) < emptyCoreRadius({ config })
}

function sampleElliptical({ config, rng }: SampleParams): Point {
	const r = config.radius * rng.random() ** RADIAL_FALLOFF_EXPONENT
	const theta = rng.random() * 2 * Math.PI
	return { x: r * Math.cos(theta), y: r * Math.sin(theta) }
}

function sampleRim({ config, rng }: SampleParams): Point {
	const rimWidth = config.maxHyperlaneDistance * LINK_DISTANCE_MARGIN
	const r = emptyCoreRadius({ config }) + rimWidth * rng.random()
	const theta = rng.random() * 2 * Math.PI
	return { x: r * Math.cos(theta), y: r * Math.sin(theta) }
}

function sampleCore({ config, rng }: SampleParams): Point {
	const r = config.shape.coreRadiusPerc * config.radius * Math.sqrt(rng.random())
	const theta = rng.random() * 2 * Math.PI
	return { x: r * Math.cos(theta), y: r * Math.sin(theta) }
}

function sampleArm({ radius, arms, numArms, rng }: ArmSampleParams): Point {
	const r = radius * rng.random() ** RADIAL_FALLOFF_EXPONENT
	const k = rng.randint(0, numArms - 1)
	const theta =
		(k * arms.separation +
			arms.tightnessWinding * (r / radius) * 360 +
			rng.uniform(-arms.width / 2, arms.width / 2)) *
		DEG
	const radial = rng.uniform(0, arms.fuzz)
	const tangential = rng.uniform(0, arms.fuzz)
	const cos = Math.cos(theta)
	const sin = Math.sin(theta)
	return {
		x: (r + radial) * cos - tangential * sin,
		y: (r + radial) * sin + tangential * cos,
	}
}

function sampleRing({ radius, ring, rng }: RingSampleParams): Point {
	const mean = (ring.offset + ring.width / 2) * radius
	const sigma = (ring.width * radius) / RING_SIGMA_DIVISOR
	let z = normal({ rng })
	while (Math.abs(z) > RING_TRUNCATION_SIGMAS) z = normal({ rng })
	const r = mean + sigma * z
	const theta = rng.random() * 2 * Math.PI
	return { x: r * Math.cos(theta), y: r * Math.sin(theta) }
}

function sampleCandidate({ config, rng }: SampleParams): Point {
	const { shape, radius } = config
	if (shape.numStarsCorePerc > 0 && rng.random() < shape.numStarsCorePerc)
		return sampleCore({ config, rng })
	const { arms, ring, numArms } = shape
	if (
		arms &&
		numArms &&
		emptyCoreRadius({ config }) > 0 &&
		rng.random() < CORE_RIM_STAR_FRACTION
	)
		return sampleRim({ config, rng })
	if (arms && numArms) {
		if (ring && rng.random() < RING_STAR_FRACTION_WITH_ARMS)
			return sampleRing({ radius, ring, rng })
		return sampleArm({ radius, arms, numArms, rng })
	}
	if (ring) return sampleRing({ radius, ring, rng })
	return sampleElliptical({ config, rng })
}

function sampleWithRejection({ config, rng }: SampleParams): SystemPositions {
	const n = config.systemCount
	const xs = new Float64Array(n)
	const ys = new Float64Array(n)
	const minDist = config.shape.starsMinDist
	const grid: SpatialGrid = { cellSize: minDist, cells: new Map() }
	let count = 0
	let attempts = 0
	const maxAttempts = n * MAX_ATTEMPTS_PER_STAR
	while (count < n) {
		if (attempts++ > maxAttempts)
			throw new Error(
				`placement stalled at ${count}/${n} systems for shape ${config.shape.id}`,
			)
		const p = sampleCandidate({ config, rng })
		if (Math.hypot(p.x, p.y) > config.radius) continue
		if (inEmptyCore({ config, x: p.x, y: p.y })) continue
		if (
			hasNeighborWithin({
				grid,
				x: p.x,
				y: p.y,
				minDist,
				xs,
				ys,
				ignore: -1,
			})
		)
			continue
		xs[count] = p.x
		ys[count] = p.y
		insertIntoGrid({ grid, index: count, x: p.x, y: p.y })
		count++
	}
	return { x: xs, y: ys }
}

function mainComponent({ positions, linkDist }: MainComponentParams): number[] {
	const n = positions.x.length
	const parent = new Int32Array(n)
	for (let i = 0; i < n; i++) parent[i] = i
	const find = (node: number): number => {
		let root = node
		while (parent[root] !== root) root = parent[root]!
		let cur = node
		while (parent[cur] !== root) {
			const up = parent[cur]!
			parent[cur] = root
			cur = up
		}
		return root
	}
	const sq = linkDist * linkDist
	for (let i = 0; i < n; i++) {
		for (let j = i + 1; j < n; j++) {
			const dx = positions.x[i]! - positions.x[j]!
			const dy = positions.y[i]! - positions.y[j]!
			if (dx * dx + dy * dy <= sq) parent[find(i)] = find(j)
		}
	}
	const members = new Map<number, number[]>()
	for (let i = 0; i < n; i++) {
		const root = find(i)
		const bucket = members.get(root)
		if (bucket) bucket.push(i)
		else members.set(root, [i])
	}
	let best: number[] = []
	for (const bucket of members.values()) if (bucket.length > best.length) best = bucket
	return best
}

function isLinked({ xs, ys, count, x, y, linkDist }: LinkedParams): boolean {
	const sq = linkDist * linkDist
	for (let i = 0; i < count; i++) {
		const dx = xs[i]! - x
		const dy = ys[i]! - y
		if (dx * dx + dy * dy <= sq) return true
	}
	return false
}

function reattachStragglers({
	positions,
	config,
	rng,
}: ReattachParams): SystemPositions {
	const linkDist = config.maxHyperlaneDistance * LINK_DISTANCE_MARGIN
	const main = mainComponent({ positions, linkDist })
	const n = config.systemCount
	const xs = new Float64Array(n)
	const ys = new Float64Array(n)
	const minDist = config.shape.starsMinDist
	const grid: SpatialGrid = { cellSize: minDist, cells: new Map() }
	main.forEach((src, i) => {
		xs[i] = positions.x[src]!
		ys[i] = positions.y[src]!
		insertIntoGrid({ grid, index: i, x: xs[i]!, y: ys[i]! })
	})
	let count = main.length
	let attempts = 0
	const maxAttempts = n * MAX_ATTEMPTS_PER_STAR
	while (count < n) {
		if (attempts++ > maxAttempts)
			throw new Error(`reattach stalled at ${count}/${n} for ${config.shape.id}`)
		const p = sampleCandidate({ config, rng })
		if (Math.hypot(p.x, p.y) > config.radius) continue
		if (inEmptyCore({ config, x: p.x, y: p.y })) continue
		if (!isLinked({ xs, ys, count, x: p.x, y: p.y, linkDist })) continue
		if (
			hasNeighborWithin({ grid, x: p.x, y: p.y, minDist, xs, ys, ignore: -1 })
		)
			continue
		xs[count] = p.x
		ys[count] = p.y
		insertIntoGrid({ grid, index: count, x: p.x, y: p.y })
		count++
	}
	return { x: xs, y: ys }
}

function centroidOf(polygon: ArrayLike<ArrayLike<number>>): Point | null {
	let area = 0
	let cx = 0
	let cy = 0
	for (let i = 0; i < polygon.length - 1; i++) {
		const [x0, y0] = polygon[i] as [number, number]
		const [x1, y1] = polygon[i + 1] as [number, number]
		const cross = x0 * y1 - x1 * y0
		area += cross
		cx += (x0 + x1) * cross
		cy += (y0 + y1) * cross
	}
	if (Math.abs(area) < 1e-9) return null
	return { x: cx / (3 * area), y: cy / (3 * area) }
}

function relaxOnce({ positions, config }: RelaxParams): SystemPositions {
	const n = config.systemCount
	const coreRadius = emptyCoreRadius({ config })
	const coreDummies = coreRadius > 0 ? config.dummyPoints : 0
	const total = n + config.dummyPoints + coreDummies
	const flat = new Float64Array(total * 2)
	for (let i = 0; i < n; i++) {
		flat[i * 2] = positions.x[i]!
		flat[i * 2 + 1] = positions.y[i]!
	}
	const dummyRadius = config.radius * DUMMY_RING_RADIUS_FACTOR
	for (let d = 0; d < config.dummyPoints; d++) {
		const theta = (2 * Math.PI * d) / config.dummyPoints
		flat[(n + d) * 2] = dummyRadius * Math.cos(theta)
		flat[(n + d) * 2 + 1] = dummyRadius * Math.sin(theta)
	}
	const dummyCoreRadius = coreRadius * CORE_DUMMY_RING_FACTOR
	for (let d = 0; d < coreDummies; d++) {
		const theta = (2 * Math.PI * d) / coreDummies
		const at = n + config.dummyPoints + d
		flat[at * 2] = dummyCoreRadius * Math.cos(theta)
		flat[at * 2 + 1] = dummyCoreRadius * Math.sin(theta)
	}
	const bound = config.radius * VORONOI_BOUND_FACTOR
	const voronoi = new Delaunay(flat).voronoi([-bound, -bound, bound, bound])

	const xs = Float64Array.from(positions.x)
	const ys = Float64Array.from(positions.y)
	const minDist = config.shape.starsMinDist
	const grid: SpatialGrid = { cellSize: minDist, cells: new Map() }
	for (let i = 0; i < n; i++)
		insertIntoGrid({ grid, index: i, x: xs[i]!, y: ys[i]! })

	for (let i = 0; i < n; i++) {
		const polygon = voronoi.cellPolygon(i)
		if (!polygon) continue
		const c = centroidOf(polygon)
		if (!c) continue
		if (Math.hypot(c.x, c.y) > config.radius) continue
		if (inEmptyCore({ config, x: c.x, y: c.y })) continue
		if (
			hasNeighborWithin({
				grid,
				x: c.x,
				y: c.y,
				minDist,
				xs,
				ys,
				ignore: i,
			})
		)
			continue
		const oldKey = gridKey({ grid, x: xs[i]!, y: ys[i]! })
		const oldBucket = grid.cells.get(oldKey)!
		oldBucket.splice(oldBucket.indexOf(i), 1)
		xs[i] = c.x
		ys[i] = c.y
		insertIntoGrid({ grid, index: i, x: c.x, y: c.y })
	}
	return { x: xs, y: ys }
}

function generate({ config, rng }: PlacementParams): SystemPositions {
	let positions = sampleWithRejection({ config, rng })
	for (let it = 0; it < config.relaxIterations; it++)
		positions = relaxOnce({ positions, config })
	return reattachStragglers({ positions, config, rng })
}

export const PLACEMENT = { generate, emptyCoreRadius }
