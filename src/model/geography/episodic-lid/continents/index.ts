import type {
	Continent,
	ContinentOutline,
	CornersInsideParams,
	DrawContinentParams,
	OutlineContinentsParams,
} from "@/model/geography/episodic-lid/continents/types"
import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import { STROKES } from "@/model/geography/episodic-lid/strokes"
import type { Point } from "@/model/geography/episodic-lid/strokes/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const C = EPISODIC_CONFIG.continents
const PLACE_SALT = 0x7e71
const DRAW_SALT = 0x7e77
const WARP_SALT = 0x7e78
const TURN = 2 * Math.PI
const RAD = Math.PI / 180

function draw({ rng, centre, reachKm }: DrawContinentParams): Continent {
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const count = Math.round(pick(C.corners))
	const gaps = Array.from({ length: count }, () => pick(C.gap))
	const whole = gaps.reduce((sum, gap) => sum + gap, 0)
	const stretch = pick(C.stretch)
	let angle = TURN * rng()
	const rough = gaps.map((gap): Point => {
		angle += (TURN * gap) / whole
		const radius = pick(C.radius)
		return [
			radius * stretch * Math.cos(angle),
			(radius / stretch) * Math.sin(angle),
		]
	})
	const area = rough.reduce((sum, [x, y], i) => {
		const [nx, ny] = rough[(i + 1) % count]
		return sum + 0.5 * (x * ny - nx * y)
	}, 0)
	const scale = reachKm * Math.sqrt(Math.PI / Math.abs(area))
	const corners = rough.map(([x, y]): Point => [scale * x, scale * y])
	const sized = ({
		share,
		km,
	}: {
		share: number
		km: readonly [number, number]
	}) => MATH.clamp({ value: share * reachKm, lo: km[0], hi: km[1] })
	const edgePoint = () => {
		const i = Math.floor(rng() * count)
		const [ax, ay] = corners[i]
		const [bx, by] = corners[(i + 1) % count]
		const t = pick(C.edgeAt)
		return {
			at: [ax + (bx - ax) * t, ay + (by - ay) * t] as const,
			along: Math.atan2(by - ay, bx - ax),
		}
	}
	const bays = Array.from({ length: Math.round(pick(C.bays.count)) }, () => {
		const { at, along } = edgePoint()
		const heading = along + Math.PI / 2 + RAD * pick(C.bays.slantDeg)
		const lengthKm = sized({ share: pick(C.bays.length), km: C.bays.km })
		const mouthKm = lengthKm * pick(C.bays.mouth)
		return STROKES.bent({
			rng,
			from: [
				at[0] - 0.5 * mouthKm * Math.cos(heading),
				at[1] - 0.5 * mouthKm * Math.sin(heading),
			],
			heading,
			lengthKm: lengthKm + 0.5 * mouthKm,
			halfKm: [mouthKm, mouthKm * pick([0.35, 0.8]), C.bays.tipKm],
			bend: C.bays.bend,
		})
	})
	const points = Array.from(
		{ length: Math.round(pick(C.points.count)) },
		() => {
			const [x, y] = corners[Math.floor(rng() * count)]
			const lengthKm = sized({ share: pick(C.points.length), km: C.points.km })
			const baseKm = lengthKm * pick(C.points.base)
			const heading = Math.atan2(y, x) + RAD * pick(C.points.slantDeg)
			return STROKES.bent({
				rng,
				from: [x - baseKm * Math.cos(heading), y - baseKm * Math.sin(heading)],
				heading,
				lengthKm: lengthKm + baseKm,
				halfKm: [baseKm, baseKm * pick([0.35, 0.75]), C.points.tipKm],
				bend: C.points.bend,
			})
		},
	)
	const slivers = Array.from(
		{ length: Math.round(pick(C.slivers.count)) },
		() => {
			const lengthKm = pick(C.slivers.km)
			const halfKm = pick(C.slivers.halfKm)
			const from = points[Math.floor(rng() * points.length)]
			if (from && rng() < C.slivers.offTip) {
				const [ax, ay] = from.points[from.points.length - 2]
				const [bx, by] = from.points[from.points.length - 1]
				const heading = Math.atan2(by - ay, bx - ax)
				const gapKm = pick(C.slivers.gapKm)
				return STROKES.bent({
					rng,
					from: [
						bx + gapKm * Math.cos(heading),
						by + gapKm * Math.sin(heading),
					],
					heading,
					lengthKm,
					halfKm: [0.5 * halfKm, halfKm, 0.3 * halfKm],
					bend: C.points.bend,
				})
			}
			const { at, along } = edgePoint()
			const outKm = halfKm + pick(C.slivers.gapKm)
			return STROKES.bent({
				rng,
				from: [
					at[0] + outKm * Math.sin(along),
					at[1] - outKm * Math.cos(along),
				],
				heading: along + 0.3 * (2 * rng() - 1),
				lengthKm,
				halfKm: [0.4 * halfKm, halfKm, 0.6 * halfKm, 0.3 * halfKm],
				bend: C.points.bend,
			})
		},
	)
	return { centre, corners, bays, points, slivers }
}

function insideKm({ corners, at: [x, y] }: CornersInsideParams): number {
	let near = Infinity
	let within = false
	for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
		const [ax, ay] = corners[i]
		const [bx, by] = corners[j]
		const dx = bx - ax
		const dy = by - ay
		const t = MATH.clamp01(
			((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
		)
		near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t))
		if (ay > y !== by > y && x < ax + ((y - ay) * dx) / dy) within = !within
	}
	return within ? near : -near
}

function outline({
	mesh,
	seed,
	...shape
}: OutlineContinentsParams): ContinentOutline {
	const n = mesh.numRegions
	const landCoverage = MATH.clamp01(shape.landCoverage)
	const rng = RNG.makeRng((seed ^ DRAW_SALT) >>> 0)
	const warp = SWELLS.waves({ mesh, seed: (seed ^ WARP_SALT) >>> 0 })
	const bent = (sign: 1 | -1) =>
		Float32Array.from({ length: n }, (_, r) => {
			const add = (sum: number, { km, ampKm }: { km: number; ampKm: number }) =>
				sum + ampKm * warp({ r, km: sign * km, octaves: 1 })
			const ragged = MATH.within({
				range: C.raggedVary,
				at: MATH.clamp01(0.5 + warp({ r, km: C.raggedWaveKm, octaves: 1 })),
			})
			return C.warp.reduce(add, 0) + ragged * C.ragged.reduce(add, 0)
		})
	const warpX = bent(1)
	const warpY = bent(-1)
	const inlandKm = new Float32Array(n).fill(-Infinity)
	const sliverKm = new Float32Array(n).fill(-Infinity)
	const bodies = SWELLS.place({
		...shape,
		landCoverage,
		seed: (seed ^ PLACE_SALT) >>> 0,
		outline: EPISODIC_CONFIG.outline,
	}).filter(({ reachKm }) => reachKm > 0)
	for (const { centre, reachKm } of bodies) {
		const { corners, bays, points, slivers } = draw({ rng, centre, reachKm })
		const flat = STROKES.plane({ mesh, centre, turn: TURN * rng() })
		for (let r = 0; r < n; r++) {
			const [px, py] = flat(r)
			const at: Point = [px + warpX[r], py + warpY[r]]
			let inside = insideKm({ corners, at })
			for (const stroke of points)
				inside = Math.max(inside, STROKES.insideKm({ stroke, at }))
			for (const stroke of bays)
				inside = Math.min(inside, -STROKES.insideKm({ stroke, at }))
			inlandKm[r] = Math.max(inlandKm[r], inside)
			for (const stroke of slivers)
				sliverKm[r] = Math.max(sliverKm[r], STROKES.insideKm({ stroke, at }))
		}
	}
	if (landCoverage <= 0.5) return { inlandKm, sliverKm }
	return {
		inlandKm: inlandKm.map((inland) => -inland),
		sliverKm: sliverKm.fill(-Infinity),
	}
}

export const CONTINENTS = { outline }
