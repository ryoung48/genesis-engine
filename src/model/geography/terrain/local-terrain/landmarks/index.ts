import { LANDFORMS } from "@/model/geography/terrain/landforms"
import type {
	FinishMarkParams,
	Landmark,
	LandmarkKind,
	LandmarksParams,
	MarkSpot,
	NearMarksParams,
	RaiseParams,
} from "@/model/geography/terrain/local-terrain/landmarks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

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
// Tables of hard rock left standing over a plain, with a second step on some
const MESAS = {
	waveKm: 17,
	tableKm: 0.23,
	stepKm: 0.13,
	belowKm: 0.1,
	roughness: 0.22,
	mostReachKm: 130,
}
const DELTA = { reachKm: 34, levelKm: 0.003, lowKm: 0.12 }

// Farthest a marker shapes the ground, against its reach
const WIDEST = 2.6
const smooth = (from: number, to: number, x: number) =>
	from < to
		? MATH.ramp({ range: [from, to], x })
		: 1 - MATH.ramp({ range: [to, from], x })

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
			center: VEC3.at({ xyz: mesh.r_xyz, cell: region }),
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
			const share =
				smooth(reachKm, 0.55 * reachKm, km) *
				smooth(DELTA.lowKm, DELTA.lowKm / 3, out.targetKm)
			out.targetKm += (DELTA.levelKm - out.targetKm) * share
			out.steepness *= 1 - 0.95 * share
			return
		}
		case "mesas":
			return
	}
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
		mesas: ({ mark, km, point: [x, y, z], height, target, gap }) => {
			const share =
				smooth(mark.reachKm, 0.6 * mark.reachKm, km) * smooth(0.5, 2.4, gap)
			if (share <= 0) return height
			const f = radiusKm / MESAS.waveKm
			const shape = noise.shape.fbm(
				...([x * f, y * f + 40 * mark.luck, z * f, 6, 0.44] as const),
			)
			const table =
				target -
				MESAS.belowKm +
				MESAS.roughness * (height - target) +
				MESAS.tableKm * smooth(0.12, 0.145, shape) +
				MESAS.stepKm * smooth(0.3, 0.325, shape)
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
