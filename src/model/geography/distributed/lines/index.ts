import type { ThroughParams } from "@/model/geography/distributed/lines/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const STEP_KM = TRACKS.stepKm

function evenly(points: Vec3[]): Vec3[] {
	const alongKm = [0]
	for (let i = 1; i < points.length; i++)
		alongKm.push(
			alongKm[i - 1] + SWELLS.apartKm({ a: points[i - 1], b: points[i] }),
		)
	const lengthKm = alongKm[alongKm.length - 1]
	const steps = Math.max(1, Math.round(lengthKm / STEP_KM))
	let i = 1
	return Array.from({ length: steps + 1 }, (_, k): Vec3 => {
		const km = (lengthKm * k) / steps
		while (i < points.length - 1 && alongKm[i] < km) i++
		const gapKm = alongKm[i] - alongKm[i - 1]
		return VEC3.unit(
			VEC3.slerp({
				from: points[i - 1],
				to: points[i],
				fraction: gapKm > 0 ? MATH.clamp01((km - alongKm[i - 1]) / gapKm) : 1,
			}),
		)
	})
}

function softened({ points, smoothKm }: ThroughParams): Vec3[] {
	const most = Math.round(smoothKm / STEP_KM / 2)
	return points.map((_, i) => {
		const half = Math.min(most, i, points.length - 1 - i)
		const sum: Vec3 = [0, 0, 0]
		for (let k = i - half; k <= i + half; k++) {
			const weight = half + 1 - Math.abs(k - i)
			for (let axis = 0; axis < 3; axis++) sum[axis] += weight * points[k][axis]
		}
		return VEC3.unit(sum)
	})
}

function through({ points, smoothKm }: ThroughParams): Track {
	const line = evenly(softened({ points: evenly(points), smoothKm }))
	const last = line.length - 1
	return {
		points: line.map((at, i) => ({
			at,
			along:
				i < last
					? WALKS.toward({ from: at, to: line[i + 1] })
					: VEC3.unit(
							VEC3.cross({
								a: VEC3.unit(VEC3.cross({ a: line[i - 1], b: at })),
								b: at,
							}),
						),
		})),
		lengthKm: last * STEP_KM,
	}
}

export const PLATE_CURVES = { through }
