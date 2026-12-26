import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Walker } from "@/model/geography/lid/walks/types"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import type {
	FrameTrackParams,
	Grain,
	TraceTrackParams,
	Track,
	TrackAtParams,
	TrackFrame,
	TurnedParams,
} from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"

const STEP_KM = SQUISHY_CONFIG.tracks.stepKm
const STRIDE = 9
const LANE_GAP = 31.7

function turned({ walker, angle }: TurnedParams): Walker {
	return {
		at: walker.at,
		along: VEC3.rotateAbout({ p: walker.along, axis: walker.at, angle }),
	}
}

function trace({ start, lengthKm, bendAt }: TraceTrackParams): Track {
	const steps = Math.max(1, Math.round(lengthKm / STEP_KM))
	const points: Walker[] = []
	let heading = start
	for (let i = 0; i <= steps; i++) {
		const angle = bendAt(i * STEP_KM)
		const walker = turned({ walker: heading, angle })
		points.push(walker)
		heading = turned({
			walker: WALKS.stride({ ...walker, km: STEP_KM }),
			angle: -angle,
		})
	}
	return { points, lengthKm: steps * STEP_KM }
}

function at({ track, km }: TrackAtParams): Walker {
	const last = track.points.length - 1
	const i = MATH.clamp({ value: Math.round(km / STEP_KM), lo: 0, hi: last })
	return track.points[i]
}

function frame({ mesh, track, reachKm }: FrameTrackParams): TrackFrame {
	const { numRegions, r_xyz } = mesh
	const { points } = track
	const last = points.length - 1
	const axes = new Float64Array(STRIDE * points.length)
	points.forEach((point, i) => {
		axes.set(point.at, STRIDE * i)
		axes.set(point.along, STRIDE * i + 3)
		axes.set(VEC3.cross({ a: point.at, b: point.along }), STRIDE * i + 6)
	})
	const alongKm = new Float32Array(numRegions)
	const acrossKm = new Float32Array(numRegions).fill(Infinity)
	const least = Math.cos(Math.min(Math.PI, reachKm / SWELLS.earthKm))
	for (let r = 0; r < numRegions; r++) {
		const x = r_xyz[3 * r]
		const y = r_xyz[3 * r + 1]
		const z = r_xyz[3 * r + 2]
		let nearest = least
		let hit = -1
		for (let i = 0; i <= last; i++) {
			const k = STRIDE * i
			const cos = x * axes[k] + y * axes[k + 1] + z * axes[k + 2]
			if (cos <= nearest) continue
			nearest = cos
			hit = i
		}
		if (hit < 0) continue
		const offset = (from: number) =>
			SWELLS.earthKm *
			Math.atan2(
				x * axes[STRIDE * hit + from] +
					y * axes[STRIDE * hit + from + 1] +
					z * axes[STRIDE * hit + from + 2],
				nearest,
			)
		alongKm[r] =
			hit * STEP_KM +
			MATH.clamp({
				value: offset(3),
				lo: hit === 0 ? -Infinity : -STEP_KM,
				hi: hit === last ? Infinity : STEP_KM,
			})
		acrossKm[r] = offset(6)
	}
	return { alongKm, acrossKm }
}

function grain(seed: number): Grain {
	const noise = new SimplexNoise(seed)
	return ({ alongKm, acrossKm, longKm, wideKm, lane }) =>
		noise.fbm(
			alongKm / longKm + LANE_GAP * lane,
			acrossKm / wideKm,
			LANE_GAP * lane,
			2,
			0.5,
		)
}

export const TRACKS = { stepKm: STEP_KM, turned, trace, at, frame, grain }
