import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	Patches,
	PlaceSwellVentsParams,
	PlanSpreadingParams,
	Swell,
	SwellBandParams,
} from "@/model/geography/episodic-lid/spreading/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const S = EPISODIC_CONFIG.spreading
const PLAN_SALT = 0x7e41
const VENT_SALT = 0x7e42
const GRAIN_SALT = 0x7e43
const RAD = Math.PI / 180
const STRIDE = 4

function trenchPoints({
	margins,
}: Pick<PlanSpreadingParams, "margins">): Vec3[] {
	return margins.flatMap(({ track }) =>
		track.points.filter((_, i) => i % (2 * STRIDE) === 0).map(({ at }) => at),
	)
}

function plan({
	mesh,
	seed,
	inlandKm,
	margins,
}: PlanSpreadingParams): Swell | null {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const trenches = trenchPoints({ margins })
	const openAt = (at: Vec3) =>
		trenches.reduce(
			(least, other) =>
				Math.min(least, SWELLS.apartKm({ a: at, b: other }) - S.trenchGapKm),
			Math.min(S.openKm, -inlandKm[nearest(at)] - 300),
		)
	let best: Track | null = null
	let most = 0
	for (let i = 0; i < S.tries; i++) {
		const at = SWELLS.randomPoint(rng)
		if (openAt(at) <= 0) continue
		const waves = S.bends.map(({ km, deg }) => ({
			km: km * (0.8 + 0.4 * rng()),
			amp: Math.SQRT2 * deg * RAD,
			phase: 2 * Math.PI * rng(),
		}))
		const track = TRACKS.trace({
			start: {
				at,
				along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
			},
			lengthKm: MATH.within({ range: S.lengthKm, at: rng() }),
			bendAt: (km) =>
				waves.reduce(
					(sum, wave) =>
						sum +
						wave.amp * Math.sin((2 * Math.PI * km) / wave.km + wave.phase),
					0,
				),
		})
		let score = 0
		let end = 0
		while (end < track.points.length) {
			const open = openAt(track.points[end].at)
			if (open <= 0) break
			score += 400 + open
			end += STRIDE
		}
		if (score <= most) continue
		most = score
		const points = track.points.slice(0, end)
		best = { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
	}
	if (!best || best.points.length < 2) return null
	return {
		track: best,
		lane: 0,
		...TRACKS.frame({
			mesh,
			track: best,
			reachKm: EPISODIC_CONFIG.basins.ridgeReachKm,
		}),
	}
}

function bandKm({ mesh, seed, swell }: SwellBandParams): Float32Array {
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const { track, alongKm, acrossKm, lane } = swell
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (let r = 0; r < mesh.numRegions; r++) {
		const across = acrossKm[r]
		if (across === Infinity) continue
		const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
		const beyond = Math.abs(alongKm[r] - along)
		const share = along / track.lengthKm
		const half =
			MATH.within({
				range: S.halfKm,
				at: MATH.smoothstep({ edge0: 0, edge1: 0.75, x: share }),
			}) *
			(1 +
				0.45 *
					grain({
						alongKm: along,
						acrossKm: 0,
						longKm: 2100,
						wideKm: 1,
						lane: lane + (across > 0 ? 0.7 : 0.2),
					})) *
			Math.sqrt(
				MATH.clamp01((Math.min(along, track.lengthKm - along) + 200) / S.endKm),
			)
		const fray =
			S.fray *
			Math.min(half, 900) *
			grain({
				alongKm: across,
				acrossKm: along + 0.35 * across,
				longKm: S.frayLongKm,
				wideKm: S.frayWideKm,
				lane: lane + 1.5,
			})
		const breaking =
			S.breakDepth *
			half *
			MATH.ramp({ range: [S.wholeShare - 0.15, 1], x: share }) *
			Math.max(
				0,
				0.12 +
					grain({
						alongKm: along,
						acrossKm: across,
						longKm: S.breakKm,
						wideKm: S.breakKm,
						lane: lane + 2.5,
					}),
			)
		out[r] = half + fray - breaking - Math.hypot(across, beyond)
	}
	return out
}

function vents({
	mesh,
	seed,
	inlandKm,
	margins,
	swell,
}: PlaceSwellVentsParams): Patches {
	if (!swell) return { vents: [], bare: [] }
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const { track } = swell
	const active: Vent[] = []
	const bare: Vent[] = []
	const wholeKm = 0.85 * track.lengthKm
	for (
		let km = draw(S.ventSpacingKm) * 0.5;
		km < wholeKm;
		km += draw(S.ventSpacingKm)
	) {
		const walker = TRACKS.at({ track, km })
		const { at } = WALKS.stride({
			at: walker.at,
			along: VEC3.cross({ a: walker.at, b: walker.along }),
			km: S.ventStrayKm * (2 * rng() - 1),
		})
		const longKm = draw(S.isle.longKm)
		active.push({
			at,
			region: nearest(at),
			kind: "rift",
			shoal:
				rng() < S.isleChance
					? {
							along: walker.along,
							longKm,
							wideKm: 0.5 * longKm,
							topKm: draw(S.isle.topKm),
							curve: 0.2,
						}
					: null,
		})
	}
	const P = S.patches
	const wanted = Math.round(draw(P.count))
	const trenches = trenchPoints({ margins })
	for (let i = 0; i < P.tries && active.length + bare.length < 60; i++) {
		if (
			bare.length +
				active.filter(({ shoal }) => shoal && shoal.topKm < 0).length >=
			wanted
		)
			break
		const from = TRACKS.at({
			track,
			km: track.lengthKm * draw([S.wholeShare, 1]),
		})
		const at = WALKS.move({
			from: from.at,
			bearing: 2 * Math.PI * rng(),
			km: P.reachKm * Math.sqrt(rng()),
		})
		if (inlandKm[nearest(at)] > -650) continue
		if (
			trenches.some((other) => SWELLS.apartKm({ a: at, b: other }) < 900) ||
			[...active, ...bare].some(
				(other) => SWELLS.apartKm({ a: at, b: other.at }) < P.apartKm,
			)
		)
			continue
		const longKm = draw(P.longKm)
		const patch: Vent = {
			at,
			region: nearest(at),
			kind: "rift",
			shoal: {
				along: VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) })),
				longKm,
				wideKm: longKm * draw(P.wideShare),
				topKm: draw(P.topKm),
				curve: draw(P.curve),
			},
		}
		if (rng() < P.ventShare) active.push(patch)
		else bare.push(patch)
	}
	return { vents: active, bare }
}

export const SPREADING = { plan, bandKm, vents }
