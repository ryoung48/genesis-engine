import type {
	BuildRiftBeltParams,
	RaisedRift,
	RaiseRiftParams,
	RiftBelt,
	RiftPoint,
	WalkPathParams,
} from "@/model/geography/young/rift-belt/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const C = YOUNG_CONFIG.rift
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const PATH_SALT = 0x71f1
const RIDGE_SALT = 0x71f2
const RAD = Math.PI / 180
const LANE = 40

function between({
	rng,
	range,
}: {
	rng: () => number
	range: readonly [number, number]
}): number {
	return range[0] + (range[1] - range[0]) * rng()
}

function walk({
	start,
	heading,
	lengthKm,
	path,
	seed,
}: WalkPathParams): RiftPoint[] {
	const bend = new SimplexNoise((seed ^ PATH_SALT) + path * 7919)
	const steps = Math.round(lengthKm / C.stepKm)
	const points: RiftPoint[] = []
	let at = start
	let along = heading
	for (let i = 0; i <= steps; i++) {
		const alongKm = i * C.stepKm
		const across = VEC3.cross({ a: at, b: along })
		points.push({
			at,
			along,
			across,
			alongKm,
			strength: MATH.ramp({
				range: [0, C.taperKm],
				x: Math.min(path === 0 ? alongKm : Infinity, lengthKm - alongKm),
			}),
			path,
		})
		const turn =
			((C.bendDeg * RAD * C.stepKm) / C.bendKm) *
			bend.noise3D(alongKm / C.bendKm, 0.5, path)
		const turned = VEC3.rotateAbout({ p: along, axis: at, angle: turn })
		const axis = VEC3.unit(VEC3.cross({ a: at, b: turned }))
		const angle = C.stepKm / EARTH_KM
		at = VEC3.unit(VEC3.rotateAbout({ p: at, axis, angle }))
		along = VEC3.unit(VEC3.rotateAbout({ p: turned, axis, angle }))
	}
	return points
}

function paths(seed: number): RiftPoint[] {
	const rng = RNG.makeRng((seed ^ PATH_SALT) >>> 0)
	const z = 2 * rng() - 1
	const theta = 2 * Math.PI * rng()
	const flat = Math.sqrt(1 - z * z)
	const start: Vec3 = [flat * Math.cos(theta), flat * Math.sin(theta), z]
	const side: Vec3 = VEC3.unit(
		VEC3.cross({ a: start, b: Math.abs(z) < 0.9 ? [0, 0, 1] : [1, 0, 0] }),
	)
	const main = walk({
		start,
		heading: VEC3.rotateAbout({
			p: side,
			axis: start,
			angle: 2 * Math.PI * rng(),
		}),
		lengthKm: between({ rng, range: C.lengthKm }),
		path: 0,
		seed,
	})
	const out = [...main]
	const branches = Math.round(between({ rng, range: C.branches }))
	for (let b = 1; b <= branches; b++) {
		const share = between({ rng, range: C.branchFrom })
		const root = main[Math.round(share * (main.length - 1))]
		const turn = between({ rng, range: C.branchTurnDeg }) * RAD
		out.push(
			...walk({
				start: root.at,
				heading: VEC3.rotateAbout({
					p: root.along,
					axis: root.at,
					angle: rng() < 0.5 ? turn : -turn,
				}),
				lengthKm: between({ rng, range: C.branchLengthKm }),
				path: b,
				seed,
			}),
		)
	}
	return out
}

function build({ mesh, seed }: BuildRiftBeltParams): RiftBelt {
	const { numRegions: n, r_xyz } = mesh
	const points = paths(seed)
	const alongKm = new Float32Array(n)
	const acrossKm = new Float32Array(n)
	const strength = new Float32Array(n)
	const within = new Float32Array(n)
	const path = new Uint8Array(n)
	const noise = new SimplexNoise((seed ^ RIDGE_SALT) >>> 0)
	const xyz = Float64Array.from(points.flatMap((point) => point.at))
	for (let r = 0; r < n; r++) {
		const x = r_xyz[3 * r]
		const y = r_xyz[3 * r + 1]
		const z = r_xyz[3 * r + 2]
		let best = 0
		let bestDot = -2
		for (let i = 0; i < points.length; i++) {
			const dot = xyz[3 * i] * x + xyz[3 * i + 1] * y + xyz[3 * i + 2] * z
			if (dot > bestDot) {
				bestDot = dot
				best = i
			}
		}
		const point = points[best]
		const p: Vec3 = [x, y, z]
		const along = VEC3.dot({ a: point.along, b: p })
		const across = VEC3.dot({ a: point.across, b: p })
		const angle = Math.acos(Math.min(1, bestDot))
		const stretch = angle / (Math.hypot(along, across) || 1)
		alongKm[r] = point.alongKm + along * stretch * EARTH_KM
		acrossKm[r] = across * stretch * EARTH_KM
		const past = Math.max(0, Math.abs(along * stretch * EARTH_KM) - C.stepKm)
		strength[r] = point.strength * Math.exp(-past / C.stepKm)
		path[r] = point.path
		const half =
			C.halfWidthKm *
			(1 + 0.35 * noise.noise3D(alongKm[r] / 1800, LANE * path[r], 3.1))
		within[r] =
			strength[r] *
			(1 -
				MATH.smoothstep({
					edge0: C.coreShare * half,
					edge1: half,
					x: Math.abs(acrossKm[r]),
				}))
	}
	return { points, alongKm, acrossKm, strength, within, path }
}

function raise({ mesh, belt, seed, heightKm }: RaiseRiftParams): RaisedRift {
	const n = mesh.numRegions
	const noise = new SimplexNoise((seed ^ RIDGE_SALT) >>> 0)
	const ridge = new Uint8Array(n)
	const valley = new Uint8Array(n)
	for (let r = 0; r < n; r++) {
		const across = belt.acrossKm[r]
		const along = belt.alongKm[r]
		const lane = LANE * belt.path[r]
		const inBelt = belt.within[r]
		if (inBelt <= 0.01) continue
		const crest =
			inBelt *
			MATH.ramp({
				range: C.ridgeFrom,
				x: noise.noise3D(
					across / C.ridgeSpacingKm +
						0.4 * noise.noise3D(along / 700, lane, 9.7),
					along / C.ridgeLengthKm + lane,
					5.3,
				),
			})
		const ground = heightKm[r]
		const sea = ground <= 0
		if (sea) {
			const floor =
				-C.floorKm * (1 + 0.6 * noise.noise3D(across / 400, along / 900, lane))
			if (heightKm[r] < floor)
				heightKm[r] += (floor - heightKm[r]) * Math.min(1, C.floorGain * inBelt)
		}
		heightKm[r] += crest * (sea ? C.ridgeSeaKm : C.ridgeLandKm)
		const trough = inBelt * Math.exp(-((across / C.valleyHalfKm) ** 2))
		heightKm[r] -= C.valleyKm * trough
		if (!sea)
			heightKm[r] = Math.max(heightKm[r], Math.min(ground, C.dryFloorKm))
		if (crest > 0.35) ridge[r] = 1
		if (trough > 0.4) valley[r] = 1
	}
	return { ridge, valley }
}

export const RIFT_BELT = { build, raise }
