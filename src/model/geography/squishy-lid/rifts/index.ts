import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	BandParams,
	BestTrackParams,
	CutCoastsParams,
	DrawTrackParams,
	FreshRoute,
	GrabenParams,
	Gulf,
	Landfall,
	LandfallParams,
	MakeRiftParams,
	OpenSiteParams,
	PlaceRiftVentsParams,
	PlanFreshParams,
	PlanRiftsParams,
	Rift,
	RiftSite,
	RiftVent,
	StressParams,
	TaperParams,
} from "@/model/geography/squishy-lid/rifts/types"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const R = SQUISHY_CONFIG.rifts
const F = SQUISHY_CONFIG.fresh
const G = SQUISHY_CONFIG.gulf
const V = SQUISHY_CONFIG.riftVents
const B = SQUISHY_CONFIG.graben
const STEP_KM = TRACKS.stepKm
const RAD = Math.PI / 180
const MAIN_SALT = 0x5b11
const FRESH_SALT = 0x5b12
const WANDER_SALT = 0x5b13
const GRAIN_SALT = 0x5b14
const GULF_SALT = 0x5b15
const VENT_SALT = 0x5b16
const FRESH_LANE = 20

function openSite({ mesh, seed, inlandKm, salt }: OpenSiteParams): RiftSite {
	const nearest = DISCS.nearest(mesh)
	const bend = new SimplexNoise((seed ^ WANDER_SALT) >>> 0)
	return {
		mesh,
		rng: RNG.makeRng((seed ^ salt) >>> 0),
		inlandAt: (at) => inlandKm[nearest(at)],
		wander: (km, lane) =>
			bend.noise3D(km / R.bendKm, lane, 0.5) +
			0.5 * bend.noise3D(km / (0.35 * R.bendKm), lane, 7.5),
		grain: TRACKS.grain((seed ^ GRAIN_SALT) >>> 0),
	}
}

function drawTrack({ site, start, lengthKm }: DrawTrackParams): Track {
	const lane = 1000 * site.rng()
	return TRACKS.trace({
		start,
		lengthKm,
		bendAt: (km) => R.bendDeg * RAD * site.wander(km, lane),
	})
}

function bestTrack({ tries, draw, score }: BestTrackParams): Track {
	let best = draw()
	let most = score(best)
	for (let i = 1; i < tries; i++) {
		const track = draw()
		const points = score(track)
		if (points <= most) continue
		best = track
		most = points
	}
	return best
}

function taper({ km, lengthKm }: TaperParams): number {
	const edge = Math.min(km, lengthKm - km) / R.taperKm
	return edge <= 0 ? 0 : Math.sin(0.5 * Math.PI * Math.min(1, edge)) ** 0.8
}

function makeRift({ site, track, halfAt, fresh, lane }: MakeRiftParams): Rift {
	return {
		track,
		halfKm: Float32Array.from(track.points, (_, i) => halfAt(i * STEP_KM)),
		fresh,
		lane,
		...TRACKS.frame({
			mesh: site.mesh,
			track,
			reachKm: 1.9 * R.halfKm[1] + R.pullReachKm,
		}),
	}
}

function plan(params: PlanRiftsParams): Rift[] {
	const site = openSite({ ...params, salt: MAIN_SALT })
	const { rng, inlandAt } = site
	const count = Math.round(MATH.within({ range: R.main, at: rng() }))
	const rifts: Rift[] = []
	for (let lane = 0; lane < count; lane++) {
		const lengthKm = MATH.within({
			range: lane === 0 ? R.firstKm : R.laterKm,
			at: rng(),
		})
		const track = bestTrack({
			tries: R.tries,
			draw: () => {
				if (lane === 0) {
					const at = SWELLS.randomPoint(rng)
					const along = WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) })
					return drawTrack({ site, start: { at, along }, lengthKm })
				}
				const { track: host } = rifts[Math.floor(rng() * rifts.length)]
				const junction = TRACKS.at({
					track: host,
					km: host.lengthKm * MATH.within({ range: R.junction, at: rng() }),
				})
				const turn =
					(rng() < 0.5 ? -1 : 1) *
					RAD *
					MATH.within({ range: R.turnDeg, at: rng() })
				const across = TRACKS.turned({
					walker: junction,
					angle: turn + (rng() < 0.5 ? Math.PI : 0),
				})
				const start = WALKS.stride({
					at: across.at,
					along: [-across.along[0], -across.along[1], -across.along[2]],
					km: MATH.within({ range: R.overshootKm, at: rng() }),
				})
				return drawTrack({
					site,
					start: {
						at: start.at,
						along: [-start.along[0], -start.along[1], -start.along[2]],
					},
					lengthKm,
				})
			},
			score: ({ points }) => {
				let total = 0
				for (let i = 0; i < points.length; i += 4) {
					const inland = inlandAt(points[i].at)
					total -= inland > 0 ? R.landWeight * inland : 0.4 * inland
					const gap = rifts.reduce<number>(
						(least, { track: other }) =>
							other.points.reduce<number>(
								(near, { at }, k) =>
									k % 6
										? near
										: Math.min(
												near,
												SWELLS.apartKm({ a: at, b: points[i].at }),
											),
								least,
							),
						R.apartKm,
					)
					total += R.apartWeight * gap
				}
				return total / points.length
			},
		})
		const swellLane = 1000 * rng()
		const halfKm = MATH.within({ range: R.halfKm, at: rng() })
		rifts.push(
			makeRift({
				site,
				track,
				lane,
				fresh: false,
				halfAt: (km) =>
					halfKm *
					(1 + R.swell * site.wander((km * R.bendKm) / R.swellKm, swellLane)) *
					taper({ km, lengthKm: track.lengthKm }),
			}),
		)
	}
	return rifts
}

function landfall({ track, inlandAt }: LandfallParams): Landfall {
	const inland = track.points.map(({ at }) => inlandAt(at))
	const coast = inland.findIndex((km) => km > 0)
	if (coast < 0) return { coast: -1, end: -1 }
	let end = coast
	while (end + 1 < inland.length && inland[end + 1] > 0) end++
	while (end > coast && inland[end] < F.endInlandKm) end--
	return { coast, end }
}

function planFresh({ rifts, ...params }: PlanFreshParams): Rift[] {
	const site = openSite({ ...params, salt: FRESH_SALT })
	const { rng, inlandAt } = site
	const { mesh, inlandKm } = params
	const edgeKm = DISCS.meshEdgeKm(mesh.numRegions)
	const shore: number[] = []
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0 && inlandKm[r] < edgeKm) shore.push(r)
	if (shore.length === 0) return []
	const wanted = Math.round(MATH.within({ range: F.count, at: rng() }))
	const fresh: Rift[] = []
	const landings: Vec3[] = []
	const axis = rifts.flatMap(({ track, halfKm }) =>
		track.points.filter((_, i) => i % 5 === 0 && halfKm[i] > 0.5 * R.halfKm[0]),
	)
	if (axis.length === 0) return []
	for (let n = 0; n < wanted; n++) {
		let best: FreshRoute | null = null
		let most = 0
		for (let i = 0; i < F.tries; i++) {
			const landing = VEC3.at({
				xyz: mesh.r_xyz,
				cell: shore[Math.floor(rng() * shore.length)],
			})
			const from = axis[Math.floor(rng() * axis.length)].at
			const landKm = MATH.within({ range: F.landKm, at: rng() })
			const seaKm = SWELLS.apartKm({ a: from, b: landing })
			if (seaKm < F.seaKm[0] || seaKm > F.seaKm[1]) continue
			const track = drawTrack({
				site,
				start: { at: from, along: WALKS.toward({ from, to: landing }) },
				lengthKm: seaKm + landKm,
			})
			const { coast, end } = landfall({ track, inlandAt })
			if (coast < 0 || coast * STEP_KM < 0.6 * F.seaKm[0]) continue
			const ashore = track.points[coast].at
			if (
				landings.some(
					(other) => SWELLS.apartKm({ a: other, b: ashore }) < F.apartKm,
				)
			)
				continue
			const crossedKm = (end - coast) * STEP_KM
			if (crossedKm < F.leastLandKm) continue
			const deepest = Math.max(
				...track.points
					.slice(coast, end + 1)
					.filter((_, k) => k % 4 === 0)
					.map(({ at }) => inlandAt(at)),
			)
			const score = crossedKm + deepest - 0.35 * coast * STEP_KM
			if (score <= most) continue
			most = score
			best = {
				coast,
				landing: ashore,
				track: {
					points: track.points.slice(0, end + 1),
					lengthKm: end * STEP_KM,
				},
			}
		}
		if (!best) break
		const { track, coast, landing } = best
		const coastKm = coast * STEP_KM
		landings.push(landing)
		fresh.push(
			makeRift({
				site,
				track,
				lane: FRESH_LANE + n,
				fresh: true,
				halfAt: (km) =>
					MATH.within({ range: F.halfKm, at: MATH.clamp01(km / coastKm) }) *
					MATH.clamp01((coastKm - F.stopKm - km) / 700),
			}),
		)
	}
	return fresh
}

function bandKm({ mesh, seed, rifts }: BandParams): Float32Array {
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (const { track, halfKm, alongKm, acrossKm, lane } of rifts)
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = acrossKm[r]
			if (across === Infinity) continue
			const along = alongKm[r]
			const beyond = Math.max(-along, along - track.lengthKm, 0)
			const i = MATH.clamp({
				value: along / STEP_KM,
				lo: 0,
				hi: halfKm.length - 1,
			})
			const low = Math.floor(i)
			const half = MATH.lerp({
				start: halfKm[low],
				end: halfKm[Math.min(low + 1, halfKm.length - 1)],
				position: i - low,
			})
			const fray =
				R.fray *
				half *
				grain({
					alongKm: along,
					acrossKm: across,
					longKm: R.frayLongKm,
					wideKm: R.frayWideKm,
					lane,
				})
			const inside = half + fray - Math.hypot(across, beyond)
			if (inside > out[r]) out[r] = inside
		}
	return out
}

function findGulfs({ rifts, inlandKm, mesh, seed }: CutCoastsParams): Gulf[] {
	const rng = RNG.makeRng((seed ^ GULF_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const gulfs: Gulf[] = []
	for (const rift of rifts) {
		const dry = rift.track.points.map(({ at }) => inlandKm[nearest(at)] > 0)
		let from = 0
		while (from < dry.length) {
			if (!dry[from]) {
				from++
				continue
			}
			let to = from
			while (to + 1 < dry.length && dry[to + 1]) to++
			const landKm = (to - from + 1) * STEP_KM
			const open = [from > 0, to < dry.length - 1]
			const neck = open[0] && open[1] && landKm < G.neckKm
			const reachKm = () =>
				neck
					? landKm
					: Math.min(
							G.reachShare * landKm,
							MATH.within({ range: G.reachKm, at: rng() }),
						)
			if (open[0])
				gulfs.push({
					rift,
					mouthKm: from * STEP_KM,
					inward: 1,
					reachKm: reachKm(),
				})
			if (open[1])
				gulfs.push({
					rift,
					mouthKm: to * STEP_KM,
					inward: -1,
					reachKm: reachKm(),
				})
			from = to + 1
		}
	}
	return gulfs
}

function cutCoasts(params: CutCoastsParams): Float32Array {
	const { mesh, seed, inlandKm } = params
	const gulfKm = new Float32Array(mesh.numRegions)
	const grain = TRACKS.grain((seed ^ GULF_SALT) >>> 0)
	const least = 0.75 * DISCS.meshEdgeKm(mesh.numRegions)
	for (const { rift, mouthKm, inward, reachKm } of findGulfs(params)) {
		const { alongKm, acrossKm, lane } = rift
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = Math.abs(acrossKm[r])
			if (across > 3 * G.mouthHalfKm) continue
			const inKm = inward * (alongKm[r] - mouthKm)
			if (inKm < -G.leadKm || inKm > reachKm) continue
			const t = MATH.clamp01(inKm / reachKm)
			const wide =
				G.mouthHalfKm *
				(1 - t) ** 0.7 *
				(1 +
					G.fray *
						grain({
							alongKm: alongKm[r],
							acrossKm: 0,
							longKm: G.frayLongKm,
							wideKm: 1,
							lane: lane + (acrossKm[r] > 0 ? 0.7 : 0.2),
						}))
			const half = Math.max(least, wide)
			const edge = across - half
			if (edge < 0 && inKm > -0.5 * G.leadKm)
				gulfKm[r] = Math.min(
					gulfKm[r],
					MATH.within({ range: G.floorKm, at: t }) *
						Math.min(1, 0.3 - edge / half),
				)
			inlandKm[r] = Math.min(inlandKm[r], edge)
		}
	}
	return gulfKm
}

function placeVents({
	mesh,
	seed,
	inlandKm,
	gulfKm,
	rifts,
}: PlaceRiftVentsParams): RiftVent[] {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const vents: RiftVent[] = []
	for (const rift of rifts) {
		let nextKm = draw(V.spacingKm) * rng()
		rift.track.points.forEach((point, i) => {
			const alongKm = i * STEP_KM
			if (alongKm < nextKm) return
			const sea = inlandKm[nearest(point.at)] <= 0
			nextKm = alongKm + draw(sea ? V.spacingKm : V.landSpacingKm)
			if (sea && rift.halfKm[i] < 0.3 * R.halfKm[0]) return
			const side = rng() < 0.5 ? -1 : 1
			const acrossKm = side * (sea ? V.offsetKm * rng() : draw(V.landOffsetKm))
			const { at } = WALKS.stride({
				at: point.at,
				along: VEC3.cross({ a: point.at, b: point.along }),
				km: acrossKm,
			})
			if (gulfKm[nearest(at)] < 0) return
			const raised = rng() < (sea ? V.shoalChance : V.uplandChance)
			vents.push({
				rift,
				alongKm,
				acrossKm,
				at,
				strike: point.along,
				sea: inlandKm[nearest(at)] <= 0,
				swellKm: raised
					? draw(sea ? V.shoalTopKm : V.uplandKm)
					: sea
						? -Infinity
						: 0,
				longKm: draw(sea ? V.shoalLongKm : V.uplandLongKm),
				wideKm: draw(sea ? V.shoalWideKm : V.uplandWideKm),
			})
		})
	}
	return vents
}

function cutGrabens({
	mesh,
	seed,
	inlandKm,
	heightKm,
	rifts,
}: GrabenParams): Uint8Array {
	const cut = new Uint8Array(mesh.numRegions)
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const half = Math.max(
		B.halfKm,
		B.minHalfEdges * DISCS.meshEdgeKm(mesh.numRegions),
	)
	for (const { track, alongKm, acrossKm, lane } of rifts)
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = Math.abs(acrossKm[r])
			if (across > 4 * B.shoulderReachKm || inlandKm[r] <= 0) continue
			const along = alongKm[r]
			const fade =
				MATH.clamp01(along / B.fadeKm) *
				MATH.clamp01((track.lengthKm - along) / B.fadeKm) *
				MATH.clamp01(inlandKm[r] / 150)
			if (fade <= 0) continue
			const share =
				1 - MATH.smoothstep({ edge0: 0.6, edge1: 1.2, x: across / half })
			const shoulder =
				B.shoulderKm *
				Math.exp(-(((across - 1.6 * half) / B.shoulderReachKm) ** 2)) *
				Math.max(
					0,
					1 +
						1.5 *
							grain({
								alongKm: along,
								acrossKm: acrossKm[r],
								longKm: V.streakLongKm,
								wideKm: V.streakWideKm,
								lane,
							}),
				)
			const floorKm =
				B.floorKm + B.keepShare * Math.max(0, heightKm[r] - B.floorKm)
			const raised = heightKm[r] + shoulder * fade * (1 - share)
			heightKm[r] = raised + Math.min(0, floorKm - raised) * share * fade
			if (share > 0.5 && fade > 0.3) cut[r] = 1
		}
	return cut
}

function stress({ mesh, rifts }: StressParams): Float32Array {
	const out = new Float32Array(mesh.numRegions)
	const reachKm =
		SQUISHY_CONFIG.stress.axisEdges * DISCS.meshEdgeKm(mesh.numRegions)
	for (const { track, alongKm, acrossKm } of rifts)
		for (let r = 0; r < mesh.numRegions; r++)
			if (
				Math.abs(acrossKm[r]) <= reachKm &&
				alongKm[r] >= 0 &&
				alongKm[r] <= track.lengthKm
			)
				out[r] = 1
	return out
}

export const RIFTS = {
	plan,
	planFresh,
	bandKm,
	cutCoasts,
	placeVents,
	cutGrabens,
	stress,
}
