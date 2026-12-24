import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Walker } from "@/model/geography/lid/walks/types"
import type {
	AddRidgeParams,
	CoastSideParams,
	Fold,
	FoldSite,
	FollowCoastParams,
	PlanFoldsParams,
	RaisedFolds,
	RaiseFoldsParams,
	RoomParams,
	SharpenFoldsParams,
} from "@/model/geography/squishy-lid/folds/types"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Grain, Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"
import { SPREAD } from "@/model/shared/spread"

const P = SQUISHY_CONFIG.plateaus
const H = SQUISHY_CONFIG.ridges
const F = SQUISHY_CONFIG.fold
const FOLD_SALT = 0x5b31
const STEP_KM = TRACKS.stepKm
const TURNS = [-2, -1, 0, 1, 2]

function followCoast({
	site,
	start,
	targetKm,
	lengthKm,
	halfKm,
}: FollowCoastParams): Track {
	const { mesh, rng, inlandAt } = site
	const at = VEC3.at({ xyz: mesh.r_xyz, cell: start })
	const miss = (walker: Walker) =>
		Math.abs(
			Math.min(
				1.6 * targetKm,
				inlandAt(WALKS.stride({ ...walker, km: P.lookKm }).at),
			) - targetKm,
		)
	const compass = VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) }))
	const tightest = STEP_KM / (P.leastRadius * halfKm)
	const steer = (from: Walker) =>
		TURNS.map((turn) =>
			TRACKS.turned({ walker: from, angle: 0.5 * turn * tightest }),
		)
			.map((walker, i) => ({
				walker,
				cost: miss(walker) + P.turnCost * Math.abs(TURNS[i]),
			}))
			.reduce((best, option) => (option.cost < best.cost ? option : best))
			.walker
	let heading = Array.from({ length: 16 }, (_, i) =>
		TRACKS.turned({
			walker: { at, along: compass },
			angle: (i * Math.PI) / 8,
		}),
	).reduce((best, walker) => (miss(walker) < miss(best) ? walker : best))
	const points = [heading]
	for (let km = 0; km < lengthKm; km += STEP_KM) {
		heading = steer(WALKS.stride({ ...heading, km: STEP_KM }))
		if (inlandAt(heading.at) < 0.45 * targetKm) break
		points.push(heading)
	}
	return { points, lengthKm: (points.length - 1) * STEP_KM }
}

function coastSide({ site, track }: CoastSideParams): number {
	const lean = track.points.reduce((sum, { at, along }) => {
		const side = VEC3.cross({ a: at, b: along })
		const back: Vec3 = [-side[0], -side[1], -side[2]]
		return (
			sum +
			site.inlandAt(WALKS.stride({ at, along: side, km: P.lookKm }).at) -
			site.inlandAt(WALKS.stride({ at, along: back, km: P.lookKm }).at)
		)
	}, 0)
	return -Math.sign(lean)
}

function plateaus(site: FoldSite): Fold[] {
	const { mesh, inlandKm, rng, riftGapAt } = site
	const radiusKm2 = SWELLS.earthKm ** 2
	const lands = SPREAD.components({
		mesh,
		isMember: (r) => inlandKm[r] > 0,
		canConnect: () => true,
	})
		.cells.map((cells) => ({
			cells,
			areaKm2:
				radiusKm2 * cells.reduce((sum, r) => sum + mesh.regionArea[r], 0),
		}))
		.filter(({ areaKm2 }) => areaKm2 > P.leastAreaKm2)
		.sort((a, b) => b.areaKm2 - a.areaKm2)
		.slice(0, P.most)
	return lands.flatMap(({ cells, areaKm2 }, lane): Fold[] => {
		const deepest = cells.reduce((most, r) => Math.max(most, inlandKm[r]), 0)
		const targetKm = MATH.clamp({
			value: P.inlandShare * deepest,
			lo: P.inlandKm[0],
			hi: P.inlandKm[1],
		})
		const size = Math.sqrt(areaKm2)
		const lengthKm = MATH.clamp({
			value: P.lengthShare * size,
			lo: P.lengthKm[0],
			hi: P.lengthKm[1],
		})
		const halfKm = Math.min(
			targetKm,
			MATH.clamp({
				value: P.halfShare * size,
				lo: P.halfKm[0],
				hi: P.halfKm[1],
			}),
		)
		const starts = cells.filter(
			(r) => Math.abs(inlandKm[r] - targetKm) < 0.25 * targetKm,
		)
		if (starts.length === 0) return []
		let best: Track | null = null
		let most = 0
		for (let i = 0; i < P.tries; i++) {
			const track = followCoast({
				site,
				start: starts[Math.floor(rng() * starts.length)],
				targetKm,
				lengthKm,
				halfKm,
			})
			const close = track.points.filter(
				({ at }) => riftGapAt(at) < P.riftGapKm,
			).length
			const score = track.lengthKm - 1.5 * STEP_KM * close
			if (score <= most) continue
			most = score
			best = track
		}
		if (!best || best.lengthKm < 0.7 * P.lengthKm[0]) return []
		return [
			{
				track: best,
				halfKm,
				coastSide: coastSide({ site, track: best }),
				peakKm: MATH.within({ range: P.peakKm, at: rng() }),
				plateau: true,
				vents: [],
				lane,
			},
		]
	})
}

function roomBeside({ at, folds }: RoomParams): number {
	return folds.reduce(
		(least, { track, halfKm }) =>
			track.points.reduce(
				(near, point, i) =>
					i % 3
						? near
						: Math.min(
								near,
								SWELLS.apartKm({ a: at, b: point.at }) -
									1.35 * halfKm -
									H.apartKm,
							),
				least,
			),
		Infinity,
	)
}

function ridge({ site, at, reachKm, lane }: AddRidgeParams): Fold {
	const { rng, inlandAt } = site
	const lengthKm = H.lengthShare * reachKm
	const base = VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) }))
	let along = base
	let widest = -Infinity
	for (let i = 0; i < H.bearings; i++) {
		const { along: option } = TRACKS.turned({
			walker: { at, along: base },
			angle: (Math.PI * i) / H.bearings,
		})
		const back: Vec3 = [-option[0], -option[1], -option[2]]
		const room = Math.min(
			inlandAt(WALKS.stride({ at, along: option, km: 0.55 * lengthKm }).at),
			inlandAt(WALKS.stride({ at, along: back, km: 0.55 * lengthKm }).at),
		)
		if (room <= widest) continue
		widest = room
		along = option
	}
	const start = WALKS.stride({
		at,
		along: [-along[0], -along[1], -along[2]],
		km: 0.5 * lengthKm,
	})
	const bend = 0.5 * (2 * rng() - 1)
	const track = TRACKS.trace({
		start: {
			at: start.at,
			along: [-start.along[0], -start.along[1], -start.along[2]],
		},
		lengthKm,
		bendAt: (km) => bend * (km / lengthKm - 0.5),
	})
	const vents: Vec3[] = []
	if (rng() < H.ventChance) {
		vents.push(TRACKS.at({ track, km: lengthKm * (0.3 + 0.25 * rng()) }).at)
		if (lengthKm > H.secondVentKm && rng() < H.secondVentChance)
			vents.push(TRACKS.at({ track, km: lengthKm * (0.68 + 0.2 * rng()) }).at)
	}
	return {
		track,
		halfKm: H.halfShare * reachKm,
		peakKm:
			MATH.within({
				range: H.peakKm,
				at: MATH.ramp({ range: H.reachKm, x: reachKm }),
			}) * MATH.within({ range: H.peakVary, at: rng() }),
		coastSide: 0,
		plateau: false,
		vents,
		lane,
	}
}

function plan(params: PlanFoldsParams): Fold[] {
	const { mesh, seed, inlandKm, islands, rifts } = params
	const nearest = DISCS.nearest(mesh)
	const rng = RNG.makeRng((seed ^ FOLD_SALT) >>> 0)
	const site: FoldSite = {
		...params,
		rng,
		inlandAt: (at) => inlandKm[nearest(at)],
		riftGapAt: (at) => {
			const r = nearest(at)
			return rifts.reduce(
				(least, { acrossKm }) => Math.min(least, Math.abs(acrossKm[r])),
				Infinity,
			)
		},
	}
	const folds = plateaus(site)
	const sizeOf = (room: number) =>
		MATH.clamp({ value: H.roomShare * room, lo: 0, hi: H.reachKm[1] })
	for (const { at } of islands) {
		const reachKm = sizeOf(site.inlandAt(at))
		if (reachKm > H.reachKm[0])
			folds.push(ridge({ site, at, reachKm, lane: folds.length }))
	}
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0) landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
	const wanted = Math.min(H.most, Math.round(landKm2 / H.perAreaKm2))
	for (let n = 0; n < wanted; n++) {
		let best = 0
		let spot: Vec3 | null = null
		for (let i = 0; i < H.candidates; i++) {
			const at = SWELLS.randomPoint(rng)
			const vary = MATH.within({ range: H.roomVary, at: rng() })
			const inland = site.inlandAt(at)
			if (inland <= H.reachKm[0]) continue
			const room =
				vary * Math.min(inland, roomBeside({ at, folds }), site.riftGapAt(at))
			if (room <= best) continue
			best = room
			spot = at
		}
		const reachKm = Math.max(
			H.reachKm[0],
			sizeOf(best) * MATH.within({ range: H.sizeVary, at: rng() }),
		)
		if (!spot || sizeOf(best) < H.reachKm[0]) break
		folds.push(ridge({ site, at: spot, reachKm, lane: folds.length }))
	}
	return folds
}

function raise({
	mesh,
	folds,
	inlandKm,
	rough,
	grain,
}: RaiseFoldsParams): RaisedFolds {
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const foldOf = new Int16Array(n).fill(-1)
	folds.forEach(
		({ track, halfKm, peakKm, plateau, coastSide: side, lane }, id) => {
			const { alongKm, acrossKm } = TRACKS.frame({
				mesh,
				track,
				reachKm: F.reach * halfKm,
			})
			const scale = plateau ? 1 : 0.55
			for (let r = 0; r < n; r++) {
				if (acrossKm[r] === Infinity || inlandKm[r] <= 0) continue
				const along = alongKm[r]
				const across = acrossKm[r]
				const beyond = Math.max(-along, along - track.lengthKm, 0)
				const inset = Math.min(along, track.lengthKm - along) / (1.1 * halfKm)
				const width =
					halfKm *
					MATH.within({ range: [0.55, 1], at: MATH.clamp01(inset) ** 0.6 }) *
					(1 +
						F.bulge *
							grain({
								alongKm: along,
								acrossKm: 0,
								longKm: F.bulgeKm * scale,
								wideKm: 1,
								lane: lane + (across > 0 ? 0.7 : 0.2),
							}))
				const warp = grain({
					alongKm: along,
					acrossKm: across,
					longKm: F.warpLongKm * scale,
					wideKm: F.warpWideKm * scale,
					lane: lane + 0.4,
				})
				const streak = grain({
					alongKm: along,
					acrossKm: across,
					longKm: F.streakLongKm * scale,
					wideKm: F.streakWideKm * Math.sqrt(scale),
					lane,
				})
				const t =
					(Math.hypot(across, beyond) / width) *
						(1 + F.coastSteep * side * Math.sign(across)) +
					F.warp * warp +
					F.streak * streak * Math.min(1, 320 / halfKm + 0.45)
				const top = plateau
					? 1 - MATH.smoothstep({ edge0: F.flat, edge1: F.edge, x: t })
					: Math.exp(-(Math.max(0, t) ** 1.7))
				const folded =
					F.ridgeKm *
					rough *
					Math.max(0, streak - 0.05) *
					MATH.ramp({ range: F.ridgeFrom, x: t }) *
					(1 - MATH.ramp({ range: F.ridgeTo, x: t }))
				const lift =
					(peakKm * top + (plateau ? 1.6 : 0.8) * folded) *
					(1 - Math.exp(-inlandKm[r] / F.gateKm))
				if (lift <= liftKm[r]) continue
				liftKm[r] = lift
				foldOf[r] = id
			}
		},
	)
	return { liftKm, foldOf }
}

function sharpen({ heightKm, groundKm, liftKm }: SharpenFoldsParams): void {
	for (let r = 0; r < heightKm.length; r++)
		heightKm[r] +=
			(groundKm[r] - heightKm[r]) *
			F.crispShare *
			(groundKm[r] > 0
				? MATH.ramp({ range: F.crispFromKm, x: liftKm[r] })
				: MATH.ramp({ range: F.crispDepthKm, x: -groundKm[r] }))
}

function grainOf(seed: number): Grain {
	return TRACKS.grain((seed ^ FOLD_SALT) >>> 0)
}

export const FOLDS = { plan, raise, sharpen, grainOf }
