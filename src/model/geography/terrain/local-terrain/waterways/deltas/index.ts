import { GROUND } from "@/model/geography/terrain/local-terrain/ground"
import type {
	ArmByParams,
	ArmParams,
	ArmPath,
	ArmsParams,
	DeltaArm,
	MeetsParams,
	TowardParams,
} from "@/model/geography/terrain/local-terrain/waterways/deltas/types"
import type { RiverLine } from "@/model/geography/terrain/local-terrain/waterways/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

// Arms leave the river by turns to either side. The first ones leave farthest from the sea and spread widest, so none
// has to cross another
const ARMS = [
	{ km: 30, turn: 0.72, share: 0.2 },
	{ km: 26, turn: -0.68, share: 0.16 },
	{ km: 16, turn: 0.56, share: 0.1 },
	{ km: 13, turn: -0.6, share: 0.12 },
	{ km: 7, turn: 0.6, share: 0.06 },
]
// Tries of an arm that has no room, as shares of its turn
const WIDER = [1, 1.4, 0.7]
// A greater river has a larger delta
const SIZE = { flow: 5000, power: 0.25, least: 0.6, most: 1.3 }
// A marker belongs to the greatest river that ends this near
const MARKER_KM = 130
// Arms keep clear of the rivers that end this near to their own
const NEAR_KM = 70
const STEP_KM = 0.6
// An arm that hasn't found the sea after this many times the river's own way there is left out
const LONGEST = 2
// The course may start this far from the river before it counts as running into it again
const CLEAR_KM = 5
const APART_KM = 1.4
// Below this the sea covers the ground for good
export const AFLOAT_KM = -0.003

const apart = (a: ArrayLike<number>, b: ArrayLike<number>) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

// One line for each arm a delta may have. Only the river's true course tells where they run, so the points here just let
// a window find them
function of({ lines, world, cells }: ArmsParams): DeltaArm[] {
	const R = world.params.planetRadiusKm
	const taken = new Set<RiverLine>()
	return cells.marks.flatMap(({ kind, center }) => {
		if (kind !== "riverDelta") return []
		let main: RiverLine | null = null
		for (const line of lines) {
			if (cells.water[line.regions.at(-1)!] !== GROUND.water.sea) continue
			if (apart(line.points.at(-1)!, center) * R > MARKER_KM) continue
			if (!main || line.flows.at(-1)! > main.flows.at(-1)!) main = line
		}
		if (!main || taken.has(main)) return []
		taken.add(main)
		const mouth = main.points.at(-1)!
		const before = main.points.at(-2)!
		const points = [
			mouth,
			...Array.from({ length: 8 }, (_, k) =>
				toward({
					from: mouth,
					to: before,
					angle: (k * Math.PI) / 4,
					far: 35 / R / apart(mouth, before),
				}),
			),
		]
		return ARMS.map(
			(): DeltaArm => ({
				main,
				points,
				flows: points.map(() => 0),
				regions: points.map(() => main.regions.at(-1)!),
				beds: points.map(() => 0),
			}),
		)
	})
}

// A point off to one side of the way between two others
function toward({ from, to, angle, far }: TowardParams): Vec3 {
	const way = to.map((value, axis) => value - from[axis]) as Vec3
	const aside = VEC3.cross({ a: from, b: way })
	return VEC3.unit(
		from.map(
			(value, axis) =>
				value +
				far * (way[axis] * Math.cos(angle) + aside[axis] * Math.sin(angle)),
		) as Vec3,
	)
}

function meets({ xyz, other, from, reach }: MeetsParams): boolean {
	const { runs } = other
	const per = Math.ceil((other.flows.length - 1) / (runs.length / 4))
	for (let at = from; 3 * at < xyz.length; at++) {
		const point = xyz.subarray(3 * at, 3 * at + 3)
		for (let run = 0; 4 * run < runs.length; run++) {
			if (
				apart(runs.subarray(4 * run, 4 * run + 3), point) >
				runs[4 * run + 3] + reach
			)
				continue
			const to = Math.min(other.flows.length - 1, (run + 1) * per)
			for (let k = run * per; k <= to; k++)
				if (apart(other.xyz.subarray(3 * k, 3 * k + 3), point) < reach)
					return true
		}
	}
	return false
}

// The middle line of an arm, from the river to the sea, or null where there is no room for it
function arm(params: ArmParams): ArmPath | null {
	for (const wider of WIDER) {
		const path = armBy({ ...params, wider })
		if (path) return path
	}
	return null
}

function armBy({
	context,
	main,
	arm,
	others,
	wider,
}: ArmByParams): ArmPath | null {
	const { lattice, cells, noise } = context
	const R = lattice.radiusKm
	const { km, turn, share } = ARMS[arm]
	const last = main.flows.length - 1
	const flow = main.flows[last]
	const reach =
		(km *
			Math.min(
				SIZE.most,
				Math.max(SIZE.least, (flow / SIZE.flow) ** SIZE.power),
			)) /
		R
	const at = (k: number): Vec3 => [
		main.xyz[3 * k],
		main.xyz[3 * k + 1],
		main.xyz[3 * k + 2],
	]
	const mouth = at(last)
	let fork = last
	while (fork > 0 && apart(at(fork), mouth) < reach) fork--
	if (!fork) return null
	const start = at(fork)
	const points: number[] = [...start]
	const steps = Math.ceil((LONGEST * reach * R) / STEP_KM)
	let afloat = false
	for (let step = 1; step <= steps && !afloat; step++) {
		const far = (step * STEP_KM) / R / reach
		// It leaves the river at an angle and comes round toward the sea
		const angle =
			turn * wider * (1.25 - 0.5 * MATH.ramp({ range: [0.2, 1.4], x: far }))
		const point = toward({ from: start, to: mouth, angle, far })
		points.push(...point)
		afloat = GROUND.spotAt({ cells, noise, point }).targetKm < AFLOAT_KM
	}
	if (!afloat || points.length < 12) return null
	const xyz = Float64Array.from(points)
	const from = Math.ceil(CLEAR_KM / STEP_KM)
	for (const other of [main, ...others])
		if (meets({ xyz, other, from, reach: APART_KM / R })) return null
	const count = xyz.length / 3
	return {
		xyz,
		flow: flow * share,
		bedKm: Float32Array.from(
			{ length: count },
			(_, k) => main.bedKm[fork] * (1 - k / (count - 1)),
		),
	}
}

export const DELTAS = { of, arm, meets, NEAR_KM, APART_KM, CLEAR_KM, AFLOAT_KM }
