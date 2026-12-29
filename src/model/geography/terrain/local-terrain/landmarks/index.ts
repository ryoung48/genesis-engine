import { LANDFORMS } from "@/model/geography/terrain/landforms"
import type {
	DeltaShareParams,
	FinishMarkParams,
	Landmark,
	LandmarkKind,
	LandmarksParams,
	MarkSpot,
	MesaTable,
	MouthParams,
	NearMarksParams,
	RaiseParams,
	TablesParams,
} from "@/model/geography/terrain/local-terrain/landmarks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"

const KINDS: readonly LandmarkKind[] = [
	"volcano",
	"caldera",
	"mesas",
	"riverDelta",
]
// A cone like Fuji's or Etna's: some 30 km across, concave, with a crater on top
const VOLCANO = {
	reachKm: 12.5,
	overKm: 0.9,
	leastKm: 1.7,
	mostKm: 3,
	curve: 1.5,
	smooth: 0.8,
	ravines: 1.9,
	worn: 0.13,
	roughness: 0.4,
	// The ground comes down to the foot from this many times the cone's reach
	moat: 2,
}
// Highest a cone may stand, against the world's own greatest height
const HIGHEST = 0.93
const DEFAULT_TOP_M = 6000
const CRATER = { reachKm: 0.75, depthKm: 0.5 }
// A ring some 18 km across around a sunken floor
const CALDERA = {
	reachKm: 17,
	rimKm: 9,
	rim: 0.6,
	floor: 0.6,
	width: 2.6,
	level: 0.8,
}
// Tables of hard rock left standing over a plain. All of a place's tops share one level, broad rubble slopes lead up to
// a cliff around each, and some carry a second, smaller table
const MESAS = {
	apartKm: 12,
	radiusKm: { least: 1.1, most: 6 },
	// Joints in the rock run one way through a country, and tables stand long that way, in groups
	long: { least: 1, most: 1.9, swing: 0.5 },
	groupKm: 45,
	empty: -0.12,
	riseKm: 0.6,
	tierKm: 0.2,
	tiered: { chance: 0.4, leastKm: 3, share: 0.45, aside: 0.35 },
	belowKm: 0.12,
	roughness: { plain: 0.25, top: 0.06 },
	rubble: { km: 1.6, share: 0.42 },
	cliffKm: 0.36,
	outline: [
		{ lengthKm: 7, share: 0.6 },
		{ lengthKm: 2.3, share: 0.3 },
		{ lengthKm: 0.9, share: 0.08 },
	],
	mostReachKm: 130,
}
// The number every chance of a table is drawn from, one channel for each
const TABLE = {
	x: 21,
	y: 22,
	z: 23,
	radius: 24,
	tier: 25,
	long: 26,
	turn: 27,
} as const
const MOST_HOPS = 6
const DELTA = { reachKm: 40, levelKm: 0.003, lowKm: 0.12, roughness: 0.12 }

const NORTH: Vec3 = [0, 0, 1]

// Farthest a marker shapes the ground, against its reach
const WIDEST = 2.6
const smooth = (from: number, to: number, x: number) =>
	from < to
		? MATH.ramp({ range: [from, to], x })
		: 1 - MATH.ramp({ range: [to, from], x })

// The marker stands on the plain behind a delta, and the delta itself lies where the water from there meets the sea
function mouthOf({ world, region }: MouthParams): Vec3 {
	const { mesh, rivers, isLand } = world
	const at = (cell: number) => VEC3.at({ xyz: mesh.r_xyz, cell })
	let land = region
	for (let hop = 0; hop < MOST_HOPS; hop++) {
		const next = rivers.drainTarget[land]
		if (next < 0) break
		if (!isLand[next])
			return VEC3.slerp({ from: at(land), to: at(next), fraction: 0.5 })
		land = next
	}
	return at(land)
}

function of({ world }: LandmarksParams): Landmark[] {
	const { mesh, landformSites: sites, params } = world
	if (!sites) return []
	const marks: Landmark[] = []
	const cellKm2 =
		(4 * Math.PI * params.planetRadiusKm ** 2) / Math.max(1, mesh.numRegions)
	const reachOf: Record<LandmarkKind, (cells: number) => number> = {
		volcano: () => VOLCANO.reachKm,
		caldera: () => CALDERA.reachKm,
		mesas: (cells) =>
			Math.min(
				MESAS.mostReachKm,
				1.15 * Math.sqrt((cells * cellKm2) / Math.PI),
			),
		riverDelta: () => DELTA.reachKm,
	}
	for (let site = 0; site < sites.region.length; site++) {
		const type = LANDFORMS.types[sites.type[site]]
		const kind = KINDS.find((known) => known === type)
		if (!kind) continue
		const region = sites.region[site]
		const own = Math.max(0, world.elevation_km[region])
		let around = 0
		const [from, to] = [mesh.adjOffset[region], mesh.adjOffset[region + 1]]
		for (let k = from; k < to; k++)
			around += Math.max(0, world.elevation_km[mesh.adjList[k]]) / (to - from)
		const topKm = Math.min(
			own + VOLCANO.overKm,
			(HIGHEST * (params.maxElevation ?? DEFAULT_TOP_M)) / 1000,
		)
		const footKm = Math.max(
			topKm - VOLCANO.mostKm,
			Math.min(topKm - VOLCANO.leastKm, around),
		)
		marks.push({
			kind,
			center:
				kind === "riverDelta"
					? mouthOf({ world, region })
					: VEC3.at({ xyz: mesh.r_xyz, cell: region }),
			region,
			topKm,
			footKm: Math.max(0.01, footKm),
			reachKm: reachOf[kind](sites.sizeCells[site]),
			luck: (region * 0.61803) % 1,
		})
	}
	return marks
}

const near = ({ marks, center, reach, radiusKm }: NearMarksParams) =>
	marks.filter(
		(mark) =>
			Math.hypot(
				mark.center[0] - center[0],
				mark.center[1] - center[1],
				mark.center[2] - center[2],
			) <
			reach + (WIDEST * mark.reachKm) / radiusKm,
	)

const deltaShare = ({ reachKm, km, targetKm }: DeltaShareParams) =>
	smooth(reachKm, 0.55 * reachKm, km) *
	smooth(DELTA.lowKm, DELTA.lowKm / 3, targetKm)

// Changes the shape a place starts from, before running water cuts it
function raise({ mark, noise, radiusKm, x, y, z, out }: RaiseParams): void {
	const { center, reachKm, footKm, luck } = mark
	const straight =
		radiusKm * Math.hypot(x - center[0], y - center[1], z - center[2])
	if (straight > WIDEST * reachKm || out.inland <= 0) return
	const f = radiusKm / 11
	const km =
		straight * (1 + 0.2 * noise.shape.noise3D(x * f + 7 * luck, y * f, z * f))
	switch (mark.kind) {
		case "volcano": {
			// Running water would wear a cone down to the hills around it, so it waits for the finish
			const share = smooth(VOLCANO.moat * reachKm, reachKm, km)
			out.targetKm += (footKm - out.targetKm) * share
			out.steepness *=
				1 - VOLCANO.smooth * smooth(WIDEST * reachKm, 1.5 * reachKm, km)
			return
		}
		case "caldera": {
			out.steepness *= 1 - 0.75 * smooth(1.3 * reachKm, reachKm, km)
			return
		}
		case "riverDelta": {
			const share = deltaShare({ reachKm, km, targetKm: out.targetKm })
			out.targetKm += (DELTA.levelKm - out.targetKm) * share
			out.steepness *= 1 - 0.95 * share
			return
		}
		case "mesas":
			return
	}
}

// The tables of a mesa country near a grid, each from its own cell of space so that every window finds the same ones
function tablesOf({
	mark,
	noise,
	points,
	radiusKm,
}: TablesParams): MesaTable[] {
	const { apartKm, radiusKm: size, long, tiered, empty } = MESAS
	const step = apartKm / radiusKm
	const middle = 3 * Math.floor(points.length / 6)
	const center: Vec3 = [points[middle], points[middle + 1], points[middle + 2]]
	const away = (k: number) =>
		Math.hypot(
			points[k] - center[0],
			points[k + 1] - center[1],
			points[k + 2] - center[2],
		)
	const reach = Math.max(away(0), away(points.length - 3)) * 1.2 + step
	const from = center.map((value) => Math.floor((value - reach) / step))
	const to = center.map((value) => Math.floor((value + reach) / step))
	const tables: MesaTable[] = []
	for (let i = from[0]; i <= to[0]; i++)
		for (let j = from[1]; j <= to[1]; j++)
			for (let k = from[2]; k <= to[2]; k++) {
				const salt =
					Math.imul(i, 73856093) ^
					Math.imul(j, 19349663) ^
					Math.imul(k, 83492791)
				const chance = (channel: number) =>
					HASH.unit({ seed: mark.region, channel, salt })
				const spot: Vec3 = [
					(i + chance(TABLE.x)) * step,
					(j + chance(TABLE.y)) * step,
					(k + chance(TABLE.z)) * step,
				]
				// Cells reach above and below the ground, and only those it passes through hold a table
				const off = Math.abs(Math.hypot(...spot) - 1) / step
				if (off > 0.5) continue
				const at = VEC3.unit(spot)
				const g = radiusKm / MESAS.groupKm
				if (noise.shape.noise3D(at[0] * g, at[1] * g, at[2] * g) < empty)
					continue
				const radius =
					size.least + (size.most - size.least) * chance(TABLE.radius) ** 1.7
				const turn =
					Math.PI * mark.luck + long.swing * (chance(TABLE.turn) - 0.5)
				const east = VEC3.unit(VEC3.cross({ a: NORTH, b: at }))
				const north = VEC3.cross({ a: at, b: east })
				const stretch =
					long.least + (long.most - long.least) * chance(TABLE.long)
				const axis = (angle: number, scale: number) =>
					east.map(
						(value, axis) =>
							scale *
							radiusKm *
							(value * Math.cos(angle) + north[axis] * Math.sin(angle)),
					) as Vec3
				const luck = chance(TABLE.tier)
				tables.push({
					at,
					radius,
					reach2: stretch * ((2 * radius + MESAS.rubble.km) / radiusKm) ** 2,
					along: axis(turn, 1 / Math.sqrt(stretch)),
					across: axis(turn + Math.PI / 2, Math.sqrt(stretch)),
					tier:
						radius > tiered.leastKm && luck < tiered.chance
							? tiered.aside * radius * (luck < tiered.chance / 2 ? 1 : -1)
							: 0,
				})
			}
	return tables
}

// Cones, rims and steps that wouldn't survive the carving, put in once the valleys are cut
function finish({
	marks,
	noise,
	radiusKm,
	points,
	heights,
	targetKm,
	gapKm,
}: FinishMarkParams): void {
	const tables = new Map(
		marks
			.filter(({ kind }) => kind === "mesas")
			.map((mark) => [mark, tablesOf({ mark, noise, points, radiusKm })]),
	)
	const heightOf: Partial<Record<LandmarkKind, (spot: MarkSpot) => number>> = {
		volcano: ({ mark, km, way, height, target }) => {
			const t = Math.max(0, 1 - km / mark.reachKm)
			// Ravines run down from the top and widen on the way
			const ravine = Math.max(
				0,
				1 - 3 * Math.abs(noise.shape.noise3D(...way(VOLCANO.ravines))),
			)
			const cone =
				(mark.topKm - mark.footKm) *
				t ** VOLCANO.curve *
				(1 - VOLCANO.worn * ravine * Math.min(1, 1.6 * (1 - t)))
			const inside = Math.max(0, 1 - (km / CRATER.reachKm) ** 2)
			const plinth =
				mark.footKm + VOLCANO.roughness * (height - target) - height
			return (
				height +
				plinth * smooth(VOLCANO.moat * mark.reachKm, mark.reachKm, km) +
				cone -
				CRATER.depthKm * (0.7 + 0.6 * mark.luck) * inside
			)
		},
		caldera: ({ mark, km, way, height, target }) => {
			const { rimKm, rim, floor, width } = CALDERA
			const off = (km - rimKm * (0.85 + 0.3 * mark.luck)) / width
			const uneven = 1 + 0.5 * noise.shape.noise3D(...way(2.2))
			const sunken = smooth(0.1, -0.9, off)
			const bottom = Math.max(0.01, target - floor + 0.2 * (height - target))
			return (
				height +
				(bottom - height) * sunken +
				rim * uneven * Math.exp(-off * off * (off < 0 ? 3 : 1))
			)
		},
		riverDelta: ({ mark: { reachKm }, km, height, target }) =>
			height +
			(target + DELTA.roughness * (height - target) - height) *
				deltaShare({ reachKm, km, targetKm: target }),
		mesas: ({ mark, km, point, height, target, gap }) => {
			const share =
				smooth(mark.reachKm, 0.6 * mark.reachKm, km) * smooth(0.4, 1.8, gap)
			if (share <= 0) return height
			const [x, y, z] = point
			let wander = 1
			for (const { lengthKm, share } of MESAS.outline) {
				const f = radiusKm / lengthKm
				wander +=
					share * noise.shape.noise3D(x * f, y * f + 40 * mark.luck, z * f)
			}
			// Km inside the edge of the nearest table, and of the smaller one on top of it
			let inside = -MESAS.rubble.km
			let upper = -1
			for (const table of tables.get(mark)!) {
				const dx = x - table.at[0]
				const dy = y - table.at[1]
				const dz = z - table.at[2]
				if (dx * dx + dy * dy + dz * dz > table.reach2) continue
				const { radius, along, across, tier } = table
				const u = dx * along[0] + dy * along[1] + dz * along[2]
				const v = dx * across[0] + dy * across[1] + dz * across[2]
				const off = Math.sqrt(u * u + v * v)
				inside = Math.max(inside, radius * wander - off)
				if (tier)
					upper = Math.max(
						upper,
						MESAS.tiered.share * radius * wander - Math.hypot(u - tier, v),
					)
			}
			const { rubble, cliffKm, riseKm, tierKm, roughness } = MESAS
			const top = smooth(0, cliffKm, inside)
			const foot = Math.max(0, 1 + Math.min(0, inside) / rubble.km) ** 1.6
			const table =
				target -
				MESAS.belowKm +
				(roughness.plain + (roughness.top - roughness.plain) * top) *
					(height - target) +
				riseKm * (rubble.share * foot + (1 - rubble.share) * top) +
				tierKm * smooth(0, cliffKm, upper)
			return height + (table - height) * share
		},
	}
	for (const mark of marks) {
		const formed = heightOf[mark.kind]
		if (!formed) continue
		const { center, reachKm, luck } = mark
		const f = radiusKm / 9
		for (let at = 0; at < heights.length; at++) {
			const point: Vec3 = [
				points[3 * at],
				points[3 * at + 1],
				points[3 * at + 2],
			]
			const away = point.map((value, k) => value - center[k])
			const straight = radiusKm * Math.hypot(...away)
			if (straight > WIDEST * reachKm || targetKm[at] <= 0) continue
			// Near the middle a cone stays round, and its foot wanders
			const wander =
				0.14 *
				Math.min(1, straight / 5) *
				noise.shape.noise3D(point[0] * f + 7 * luck, point[1] * f, point[2] * f)
			heights[at] = formed({
				mark,
				point,
				km: straight * (1 + wander),
				way: (often) =>
					away.map(
						(value) =>
							(often * radiusKm * value) / (straight + 0.01) + 9 * luck,
					) as Vec3,
				height: heights[at],
				target: targetKm[at],
				gap: gapKm[at],
			})
		}
	}
}

export const LANDMARKS = { of, near, raise, finish }
