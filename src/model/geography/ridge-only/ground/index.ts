import { FLOW } from "@/model/geography/deformable-lid/flow"
import { STREAKS } from "@/model/geography/deformable-lid/streaks"
import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import { STRAITS } from "@/model/geography/distributed/straits"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import { DISCS } from "@/model/geography/lid/discs"
import { PUDDLES } from "@/model/geography/lid/puddles"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import type { LaidLineShape } from "@/model/geography/lid/sea-lines/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { RIDGE_ARMS } from "@/model/geography/ridge-only/arms"
import type {
	PlanLinesParams,
	RidgeOnlyGround,
	RidgeOnlyGroundParams,
} from "@/model/geography/ridge-only/ground/types"
import { RIDGE_OUTLINE } from "@/model/geography/ridge-only/outline"
import { PLATEAUS } from "@/model/geography/ridge-only/plateaus"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { TRAILS } from "@/model/geography/ridge-only/trails"
import { FLOW_GUIDE } from "@/model/geography/sluggish-lid/flow-guide"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import { RISES } from "@/model/geography/sluggish-lid/rises"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const C = RIDGE_ONLY_CONFIG
const G = C.guide
const S = C.streaks
const COAST = C.coast
const PLAIN = C.plain
const SEABED = C.seabed
const RIDGE_SALT = 0xa501
const SEAM_SALT = 0xa502
const FLOW_SALT = 0xa503
const STREAK_SALT = 0xa504
const EDGE_SALT = 0xa505
const SHORE_SALT = 0xa506
const RELIEF_SALT = 0xa507
const PLAIN_SALT = 0xa508
const HIGH_SALT = 0xa509
const SEA_SALT = 0xa50a
const DEFAULT_ROUGHNESS = 0.4

function planRidges({
	mesh,
	seed,
	inlandKm,
	bodies,
	landCoverage,
}: PlanLinesParams): SeaLine[] {
	const rng = RNG.makeRng((seed ^ RIDGE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const { main, second, enclosed, mostEnclosed, secondChance, frameKm } =
		C.ridges
	const lay = (shapes: readonly LaidLineShape[]) =>
		SEA_LINES.lay({
			rng,
			shapes,
			roomAt: (at) => -inlandKm[nearest(at)],
		}).filter((track) => track !== null)
	const open =
		landCoverage > 0.5
			? []
			: lay(rng() < secondChance ? [main, second] : [main])
	const tracks =
		open.length > 0
			? open
			: lay(
					Array.from(
						{ length: Math.min(mostEnclosed, bodies.length) },
						() => enclosed,
					),
				)
	return tracks.map((track, lane) => ({
		track,
		lane,
		...TRACKS.frame({ mesh, track, reachKm: frameKm }),
	}))
}

function joined([first, second]: Track[]): Track {
	const points = [
		...first.points
			.slice(1)
			.reverse()
			.map(({ at, along }) => ({
				at,
				along: [-along[0], -along[1], -along[2]] as typeof along,
			})),
		...second.points,
	]
	return { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
}

function planSeams({
	mesh,
	seed,
	inlandKm,
	bodies,
	landCoverage,
}: PlanLinesParams): SeaLine[] {
	const nearest = DISCS.nearest(mesh)
	const tracks =
		landCoverage > 0.5
			? SEA_LINES.lay({
					rng: RNG.makeRng((seed ^ SEAM_SALT) >>> 0),
					shapes: Array.from(
						{
							length: Math.round(
								(4 * Math.PI * SWELLS.earthKm ** 2 * landCoverage) /
									C.seams.landKm2,
							),
						},
						() => C.seams,
					),
					roomAt: (at) => inlandKm[nearest(at)],
				}).filter((track) => track !== null)
			: bodies.map(({ arms }) =>
					joined(
						arms
							.map(({ track }) => track)
							.sort((a, b) => b.lengthKm - a.lengthKm)
							.slice(0, 2),
					),
				)
	return tracks.map((track, lane) => ({
		track,
		lane,
		...TRACKS.frame({ mesh, track, reachKm: C.seams.frameKm }),
	}))
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: RidgeOnlyGroundParams): RidgeOnlyGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const seas = landCoverage > 0.5
	const rough = roughness / DEFAULT_ROUGHNESS
	const salted = (salt: number) => (seed ^ salt) >>> 0
	const bodies = RIDGE_ARMS.plan({ seed, shape })
	const arms = RIDGE_OUTLINE.frame({ mesh, bodies })
	const outline = RIDGE_OUTLINE.draw({ mesh, seed, bodies, arms, landCoverage })
	const { owner } = outline
	const sizeKm = Float32Array.from(owner, (body) =>
		body < 0 ? COAST.mostKm : Math.min(COAST.mostKm, bodies[body].sizeKm),
	)
	const lines = {
		mesh,
		seed,
		inlandKm: outline.inlandKm,
		bodies,
		landCoverage,
	}
	const ridges = planRidges(lines)
	const seams = planSeams(lines)
	const heading = FLOW.heading({
		mesh,
		seed: salted(FLOW_SALT),
		belts: FLOW_GUIDE.blend({
			mesh,
			guides: [
				...arms.map((arm) => ({
					...arm,
					reachKm: Math.max(G.leastReachKm, G.armReach * arm.halfKm[1]),
					angle: 0,
				})),
				...(seas
					? seams.map((seam) => ({
							...seam,
							reachKm: G.seamReachKm,
							angle: 0,
						}))
					: []),
				...ridges.map((ridge) => ({
					...ridge,
					reachKm: G.ridgeReachKm,
					angle: Math.PI / 2,
				})),
			],
		}),
		rings: {
			t: new Float32Array(0),
			nearest: new Int16Array(n).fill(-1),
			broken: new Float32Array(0),
		},
		coronae: [],
	})
	const paths = FLOW.trace({ mesh, heading, reachKm: S.mostKm })
	const drawn = STREAKS.drawer({ mesh, seed: salted(STREAK_SALT), paths })
	const thin = drawn(S.thin)
	const wide = drawn(S.wide)
	const tongue = drawn(S.tongue)

	const edge = SWELLS.waves({ mesh, seed: salted(EDGE_SALT) })
	const depthKm = FLOW.smear({
		paths,
		km: COAST.edgeSmearKm,
		values: outline.inlandKm.map(
			(inland, r) =>
				inland +
				sizeKm[r] *
					(COAST.broadShare *
						edge({ r, km: COAST.broadPitch * sizeKm[r], octaves: 2 }) +
						COAST.fineShare *
							edge({ r, km: COAST.finePitch * sizeKm[r], octaves: 2 })),
		),
	})
	const shore = FLOW.smear({
		paths,
		km: COAST.grain.smearKm,
		values: TEXTURE.field({
			mesh,
			seed: salted(SHORE_SALT),
			layer: COAST.grain.layer,
		}),
	})
	const sliverKm = seas
		? new Float32Array(n).fill(-Infinity)
		: RIDGE_OUTLINE.sliverKm({
				mesh,
				slivers: RIDGE_OUTLINE.slivers({
					mesh,
					seed,
					bodies,
					outline,
					ridges,
					heading,
				}),
				broken: thin.map((value, r) => 0.55 * value + 0.45 * wide[r]),
			})
	const inlandKm = depthKm.map((inland, r) => {
		const room = Math.min(1, sizeKm[r] / COAST.grain.fullKm)
		return Math.max(
			sliverKm[r],
			inland +
				room *
					(COAST.tongueKm * tongue[r] +
						COAST.thinKm * thin[r] +
						rough * COAST.grain.ampKm * shore[r]),
		)
	})
	const settle = () => {
		const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage })
		for (let r = 0; r < n; r++) inlandKm[r] -= shoreKm
	}
	settle()
	for (let pass = 0; pass < C.puddles.passes; pass++) {
		for (const r of PUDDLES.find({
			mesh,
			heightKm: inlandKm,
			fromKm2: C.puddles.fromKm2,
		}))
			inlandKm[r] = C.puddles.inlandKm
		if (!seas) STRAITS.open({ mesh, level: inlandKm, ...C.straits.inland })
		if (pass < C.puddles.passes - 1) settle()
	}

	const relief = SWELLS.waves({ mesh, seed: salted(RELIEF_SALT) })
	const inlandMost = seas
		? depthKm.filter((km) => km > 0).sort()
		: new Float32Array(0)
	const deepLandKm = inlandMost[Math.floor(0.8 * inlandMost.length)] ?? 1
	const foldShare = PLATEAUS.foldShare({
		mesh,
		seed,
		outline,
		bodies,
		arms,
		seams: seas ? seams : [],
		ridges,
	})
	const liftKm = PLATEAUS.raise({
		mesh,
		inlandKm,
		depthKm,
		fullKm: Float32Array.from(owner, (body) =>
			seas || body < 0 ? deepLandKm : C.plateau.fullShare * bodies[body].sizeKm,
		),
		cores: PLATEAUS.cores({
			seed,
			bodies: seas ? [] : bodies,
			seams: seas ? seams : [],
		}),
		thin,
		wide,
		fold: drawn(S.fold),
		foldShare,
		rough,
	})
	const riseKm = RISES.raise({
		mesh,
		seed,
		ridges,
		thin,
		rough,
		shape: C.rise,
	})
	const grains = TEXTURE.grains({
		mesh,
		seeds: {
			plain: salted(PLAIN_SALT),
			highland: salted(HIGH_SALT),
			sea: salted(SEA_SALT),
		},
		texture: C.texture,
	})
	for (const kind of ["plain", "highland"] as const)
		grains[kind] = FLOW.smear({
			paths,
			values: grains[kind],
			km: C.texture.landSmearKm,
		})
	const coat = TEXTURE.coat({ grains, rough, texture: C.texture })
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const streak = 0.6 * thin[r] + 0.4 * wide[r]
		if (inland > 0) {
			liftKm[r] *= coat.liftGain(r)
			heightKm[r] = Math.max(
				0.02,
				coat.plainKm({
					r,
					km:
						PLAIN.topKm +
						PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 }) +
						rough * PLAIN.streakKm * streak,
				}) *
					(1 - Math.exp(-inland / PLAIN.riseKm)) +
					liftKm[r],
			)
			continue
		}
		const outKm = Math.max(
			0.3 * -inland,
			-inland *
				MATH.within({
					range: SEABED.shelfVary,
					at: MATH.clamp01(
						0.5 + relief({ r, km: SEABED.shelfWaveKm, octaves: 1 }),
					),
				}) -
				SEABED.frayKm *
					(0.6 * tongue[r] + 0.4 * wide[r]) *
					MATH.ramp({ range: SEABED.frayFromKm, x: -inland }),
		)
		heightKm[r] = Math.min(
			-0.01,
			Math.max(
				SWELLS.seabedKm({
					r,
					outKm,
					grainKm: 0,
					deepGrain: 0,
					relief,
					seabed: SEABED,
				}) +
					rough *
						SEABED.streakKm *
						streak *
						MATH.ramp({ range: [60, 500], x: outKm }) +
					coat.seaKm({ r, outKm }),
				riseKm[r],
			),
		)
	}
	const trails = TRAILS.plan({ mesh, seed, inlandKm, ridges })
	const bare = heightKm.slice()
	DEFORMABLE_VENTS.raise({
		mesh,
		vents: trails.shoals,
		streak: thin,
		heightKm,
	})
	const trailKm = heightKm.map((height, r) => height - bare[r])
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	for (let r = 0; r < n; r++) {
		heightKm[r] -= shoreKm
		if (heightKm[r] > 0) heightKm[r] *= tall
	}
	for (const r of PUDDLES.find({
		mesh,
		heightKm,
		fromKm2: C.puddles.fromKm2,
	}))
		heightKm[r] = C.waterline.dryKm
	return {
		bodies,
		owner,
		inlandKm,
		heightKm,
		liftKm,
		foldShare,
		riseKm,
		trailKm,
		ridges,
		seams,
		vents: [
			...RISES.vents({ mesh, seed, ridges, shape: C.rise }).map(
				({ at, kind }): EpisodicVent => ({ at, kind, strike: null }),
			),
			...trails.vents.map(
				(at): EpisodicVent => ({ at, kind: "hotspot", strike: null }),
			),
		],
	}
}

export const RIDGE_ONLY_GROUND = { build }
