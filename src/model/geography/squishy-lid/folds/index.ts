import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	AddRidgeParams,
	AddRidgesParams,
	CoastSideParams,
	FitPlateauParams,
	FlareParams,
	Fold,
	FoldSite,
	PlanFoldsParams,
	PlanRidgesParams,
	RaisedFolds,
	RaiseFoldsParams,
	RoomParams,
	SharpenFoldsParams,
	SpurParams,
	WindingTrackParams,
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
const F = SQUISHY_CONFIG.fold
const FOLD_SALT = 0x5b31
const RAD = Math.PI / 180

function windingTrack({ site, start, lengthKm }: WindingTrackParams): Track {
	const { mesh, rng } = site
	const at = VEC3.at({ xyz: mesh.r_xyz, cell: start })
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const along = VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) }))
	const swing = (rng() < 0.5 ? -1 : 1) * draw(P.swingDeg) * RAD
	const cycles = draw(P.cycles)
	const phase = draw(P.phase)
	return TRACKS.trace({
		start: { at, along },
		lengthKm,
		bendAt: (km) =>
			swing * Math.cos(2 * Math.PI * (phase + (cycles * km) / lengthKm)),
	})
}

function flareAt({ flare, share }: FlareParams): number {
	return MATH.within({
		range: flare,
		at: MATH.smoothstep({ edge0: 0, edge1: 1, x: share }),
	})
}

function fit({
	site,
	track,
	targetKm,
	halfKm,
	flare,
}: FitPlateauParams): number {
	const last = track.points.length - 1
	let short = 0
	let stray = 0
	let close = 0
	let count = 0
	for (let i = 0; i <= last; i += 2) {
		const { at } = track.points[i]
		const inland = site.inlandAt(at)
		const wanted = P.room * halfKm * flareAt({ flare, share: i / last })
		short += Math.max(0, wanted - inland) / halfKm
		stray += Math.min(1, Math.abs(inland - targetKm) / targetKm)
		if (site.riftGapAt(at) < P.riftGapKm) close++
		count++
	}
	if (short / count > P.mostShort) return 0
	return (
		track.lengthKm *
		(1 -
			P.shortCost * (short / count) -
			P.strayCost * (stray / count) -
			P.riftCost * (close / count))
	)
}

function spur({ site, plateau, side, lane }: SpurParams): Fold {
	const { rng } = site
	const { track, halfKm, peakKm } = plateau
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const root = TRACKS.at({ track, km: track.lengthKm * draw(P.spur.from) })
	return {
		track: TRACKS.trace({
			start: TRACKS.turned({
				walker: root,
				angle: side * draw(P.spur.turnDeg) * RAD,
			}),
			lengthKm: halfKm * draw(P.spur.length),
			bendAt: (km) => (side * 0.4 * km) / (4 * halfKm),
		}),
		halfKm: P.spur.halfShare * halfKm,
		flare: [1.2, 0.6],
		coastSide: 0,
		peakKm: P.spur.peakShare * peakKm,
		plateau: true,
		skirts: false,
		vents: [],
		lane,
	}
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
	const { mesh, inlandKm, rng } = site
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
		const longest = MATH.clamp({
			value: P.lengthShare * size,
			lo: 0,
			hi: P.lengthKm[1],
		})
		const starts = cells.filter((r) => inlandKm[r] > 0.4 * targetKm)
		let best: Fold | null = null
		let most = 0
		for (const scale of P.scales) {
			const lengthKm = scale * longest
			if (lengthKm < P.lengthKm[0]) continue
			const halfKm = P.halfShare * lengthKm
			for (let i = 0; i < P.tries; i++) {
				const track = windingTrack({
					site,
					start: starts[Math.floor(rng() * starts.length)],
					lengthKm,
				})
				const score = fit({ site, track, targetKm, halfKm, flare: P.flare })
				if (score <= most) continue
				most = score
				best = {
					track,
					halfKm,
					flare: P.flare,
					coastSide: coastSide({ site, track }),
					peakKm: 0,
					plateau: true,
					skirts: false,
					vents: [],
					lane,
				}
			}
		}
		if (!best) return []
		const plateau = {
			...best,
			peakKm: MATH.within({ range: P.peakKm, at: rng() }),
		}
		return [
			plateau,
			spur({
				site,
				plateau,
				side: -(plateau.coastSide || 1),
				lane: lane + 0.5,
			}),
		]
	})
}

function roomBeside({ at, folds, apartKm }: RoomParams): number {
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
									apartKm,
							),
				least,
			),
		Infinity,
	)
}

function ridge({ site, shape: H, at, reachKm, lane }: AddRidgeParams): Fold {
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
		flare: [1, 1],
		peakKm:
			MATH.within({
				range: H.peakKm,
				at: MATH.ramp({ range: H.reachKm, x: reachKm }),
			}) * MATH.within({ range: H.peakVary, at: rng() }),
		coastSide: 0,
		plateau: false,
		skirts: false,
		vents,
		lane,
	}
}

function openSite({ seed, ...params }: PlanFoldsParams): FoldSite {
	const { mesh, inlandKm, rifts } = params
	const nearest = DISCS.nearest(mesh)
	return {
		...params,
		rng: RNG.makeRng((seed ^ FOLD_SALT) >>> 0),
		inlandAt: (at) => inlandKm[nearest(at)],
		riftGapAt: (at) => {
			const r = nearest(at)
			return rifts.reduce(
				(least, { acrossKm }) => Math.min(least, Math.abs(acrossKm[r])),
				Infinity,
			)
		},
	}
}

function addRidges({ site, folds, shape: H }: AddRidgesParams): Fold[] {
	const { mesh, inlandKm, islands, rng } = site
	const out = [...folds]
	const sizeOf = (room: number) =>
		MATH.clamp({ value: H.roomShare * room, lo: 0, hi: H.reachKm[1] })
	for (const { at } of islands) {
		const reachKm = sizeOf(site.inlandAt(at))
		if (reachKm > H.reachKm[0])
			out.push(ridge({ site, shape: H, at, reachKm, lane: out.length }))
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
			const beside = roomBeside({ at, folds: out, apartKm: H.apartKm })
			const room = vary * Math.min(inland, beside, site.riftGapAt(at))
			if (room <= best) continue
			best = room
			spot = at
		}
		const reachKm = Math.max(
			H.reachKm[0],
			sizeOf(best) * MATH.within({ range: H.sizeVary, at: rng() }),
		)
		if (!spot || sizeOf(best) < H.reachKm[0]) break
		out.push(ridge({ site, shape: H, at: spot, reachKm, lane: out.length }))
	}
	return out
}

function plan(params: PlanFoldsParams): Fold[] {
	const site = openSite(params)
	return addRidges({
		site,
		folds: plateaus(site),
		shape: SQUISHY_CONFIG.ridges,
	})
}

function planRidges({ folds, shape, ...params }: PlanRidgesParams): Fold[] {
	return addRidges({ site: openSite(params), folds, shape })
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
		(
			{ track, halfKm, flare, peakKm, plateau, skirts, coastSide: side, lane },
			id,
		) => {
			const { alongKm, acrossKm } = TRACKS.frame({
				mesh,
				track,
				reachKm: F.reach * halfKm * Math.max(...flare),
			})
			const scale = plateau ? 1 : 0.55
			for (let r = 0; r < n; r++) {
				if (acrossKm[r] === Infinity || inlandKm[r] <= 0) continue
				const across = acrossKm[r]
				const along =
					alongKm[r] +
					F.endRagged *
						halfKm *
						grain({
							alongKm: 0,
							acrossKm: across,
							longKm: 1,
							wideKm: F.endWideKm * scale,
							lane: lane + 0.9,
						})
				const beyond = Math.max(-along, along - track.lengthKm, 0)
				const inset = Math.min(along, track.lengthKm - along) / (1.1 * halfKm)
				const width =
					halfKm *
					flareAt({
						flare,
						share: MATH.clamp01(along / track.lengthKm),
					}) *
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
				const inward = skirts || (plateau && side * across < 0)
				const folded =
					F.ridgeKm *
					rough *
					(inward ? F.foothill : 1) *
					Math.max(0, streak - 0.05) *
					MATH.ramp({ range: F.ridgeFrom, x: t }) *
					(1 - MATH.ramp({ range: inward ? F.foothillTo : F.ridgeTo, x: t }))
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

export const FOLDS = { plan, planRidges, raise, sharpen, grainOf }
