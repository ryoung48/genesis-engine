import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	DrawOutlineParams,
	FrameArmsParams,
	FramedArm,
	Outline,
	PlanSliversParams,
	Sliver,
	SliverFieldParams,
} from "@/model/geography/ridge-only/outline/types"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const B = RIDGE_ONLY_CONFIG.bodies
const L = RIDGE_ONLY_CONFIG.slivers
const BULGE_SALT = 0xa201
const SLIVER_SALT = 0xa202
const FAR_KM = Math.PI * SWELLS.earthKm
const LEVEL_PASSES = 3

function frame({ mesh, bodies }: FrameArmsParams): FramedArm[] {
	return bodies.flatMap(({ arms }, body) =>
		arms.map((arm) => ({
			...arm,
			body,
			...TRACKS.frame({ mesh, track: arm.track, reachKm: FAR_KM }),
		})),
	)
}

function draw({
	mesh,
	seed,
	bodies,
	arms,
	landCoverage,
}: DrawOutlineParams): Outline {
	const n = mesh.numRegions
	const sea = landCoverage > 0.5
	const owner = new Int16Array(n).fill(-1)
	const armOf = new Int16Array(n).fill(-1)
	if (bodies.length === 0)
		return {
			inlandKm: new Float32Array(n).fill(sea ? FAR_KM : -FAR_KM),
			owner,
			armOf,
		}
	const grain = TRACKS.grain((seed ^ BULGE_SALT) >>> 0)
	const sums = bodies.map(() => new Float64Array(n))
	const deepest = new Float32Array(n).fill(-Infinity)
	arms.forEach(({ track, halfKm, alongKm, acrossKm, body }, id) => {
		const blendKm = B.blendShare * bodies[body].sizeKm
		for (let r = 0; r < n; r++) {
			const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
			const at = along / track.lengthKm
			const side = grain({
				alongKm: along,
				acrossKm: 0,
				longKm: B.bulgeKm,
				wideKm: 1,
				lane: id + (acrossKm[r] > 0 ? 0.7 : 0.3),
			})
			const inside =
				DISTRIBUTED_BODIES.valueAt({ values: halfKm, at }) *
					(1 + B.bulge * side * MATH.clamp01(3 * at)) -
				Math.hypot(acrossKm[r], alongKm[r] - along)
			sums[body][r] += Math.exp(inside / blendKm)
			if (inside <= deepest[r]) continue
			deepest[r] = inside
			armOf[r] = id
		}
	})
	const fields = sums.map((sum, body) => {
		const blendKm = B.blendShare * bodies[body].sizeKm
		return Float32Array.from(sum, (value) =>
			Math.max(-FAR_KM, blendKm * Math.log(value)),
		)
	})
	const inlandKm = new Float32Array(n)
	const share = B.share * (sea ? 1 - landCoverage : landCoverage)
	for (let pass = 0; pass <= LEVEL_PASSES; pass++) {
		inlandKm.fill(-Infinity)
		fields.forEach((field, body) => {
			for (let r = 0; r < n; r++) {
				if (field[r] <= inlandKm[r]) continue
				inlandKm[r] = field[r]
				owner[r] = body
			}
		})
		if (pass === LEVEL_PASSES) break
		fields.forEach((field, body) => {
			const own = Float32Array.from(field, (value, r) =>
				owner[r] === body ? value : -Infinity,
			)
			const shoreKm = SWELLS.shoreLevel({
				mesh,
				inlandKm: own,
				landCoverage: share * bodies[body].weight,
			})
			if (shoreKm === -Infinity) return
			for (let r = 0; r < n; r++) field[r] -= shoreKm
		})
	}
	const second = new Float32Array(n).fill(-Infinity)
	fields.forEach((field, body) => {
		for (let r = 0; r < n; r++)
			if (owner[r] !== body) second[r] = Math.max(second[r], field[r])
	})
	for (let r = 0; r < n; r++)
		inlandKm[r] = Math.min(inlandKm[r], inlandKm[r] - second[r] - B.neckKm)
	return {
		inlandKm: sea ? inlandKm.map((inside) => -inside) : inlandKm,
		owner,
		armOf,
	}
}

function slivers({
	mesh,
	seed,
	bodies,
	outline: { inlandKm, owner },
	ridges,
	heading,
}: PlanSliversParams): Sliver[] {
	const rng = RNG.makeRng((seed ^ SLIVER_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const out: Sliver[] = []
	bodies.forEach(({ sizeKm }, body) => {
		if (sizeKm < L.fromKm) return
		let left = Math.round(draw(L.count))
		for (let i = 0; i < L.tries && left > 0; i++) {
			const at = SWELLS.randomPoint(rng)
			const cell = nearest(at)
			if (owner[cell] !== body) continue
			if (-inlandKm[cell] < L.offKm[0] || -inlandKm[cell] > L.offKm[1]) continue
			if (
				ridges.some(({ acrossKm }) => Math.abs(acrossKm[cell]) < L.ridgeGapKm)
			)
				continue
			if (
				out.some(
					(other) =>
						SWELLS.apartKm({ a: at, b: other.at }) <
						L.apartKm + 0.5 * other.lengthKm,
				)
			)
				continue
			out.push({
				at,
				along: VEC3.at({ xyz: heading, cell }),
				lengthKm: draw(L.lengthKm),
				halfKm: draw(L.halfKm),
			})
			left--
		}
	})
	return out
}

function sliverKm({
	mesh,
	slivers: lands,
	broken,
}: SliverFieldParams): Float32Array {
	const nearest = DISCS.nearest(mesh)
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (const { at, along, lengthKm, halfKm } of lands) {
		const side = VEC3.cross({ a: at, b: along })
		const longKm = 0.5 * lengthKm
		for (const { region: r } of DISCS.gather({
			mesh,
			region: nearest(at),
			reachKm: longKm + L.reachKm,
		})) {
			const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			const u = SWELLS.earthKm * VEC3.dot({ a: p, b: along })
			const v = SWELLS.earthKm * VEC3.dot({ a: p, b: side })
			const t = Math.hypot(u / longKm, v / halfKm)
			const insideKm = t < 1 ? halfKm * (1 - t) : Math.hypot(u, v) * (1 / t - 1)
			out[r] = Math.max(
				out[r],
				insideKm + halfKm * L.breakShare * broken[r] - L.wornKm,
			)
		}
	}
	return out
}

export const RIDGE_OUTLINE = {
	frame,
	draw,
	slivers,
	sliverKm,
}
