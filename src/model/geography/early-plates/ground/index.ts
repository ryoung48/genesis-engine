import { FLOW } from "@/model/geography/deformable-lid/flow"
import { STREAKS } from "@/model/geography/deformable-lid/streaks"
import type { Range } from "@/model/geography/distributed/bodies/types"
import { DISTRIBUTED_HIGHLANDS } from "@/model/geography/distributed/highlands"
import { DISTRIBUTED_ISLES } from "@/model/geography/distributed/isles"
import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { STRAITS } from "@/model/geography/distributed/straits"
import { EARLY_CONTINENTS } from "@/model/geography/early-plates/continents"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type {
	EarlyGround,
	EarlyGroundParams,
	PlanCollisionsParams,
} from "@/model/geography/early-plates/ground/types"
import { EARLY_HIGHLANDS } from "@/model/geography/early-plates/highlands"
import { EARLY_ISLES } from "@/model/geography/early-plates/isles"
import type { Chain } from "@/model/geography/early-plates/isles/types"
import { EARLY_OUTLINE } from "@/model/geography/early-plates/outline"
import { EARLY_RIDGES } from "@/model/geography/early-plates/spreading"
import { TRENCHES } from "@/model/geography/episodic-lid/trenches"
import { DISCS } from "@/model/geography/lid/discs"
import { PUDDLES } from "@/model/geography/lid/puddles"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { FLOW_GUIDE } from "@/model/geography/sluggish-lid/flow-guide"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const C = EARLY_CONFIG
const G = C.guide
const S = C.streaks
const PLAIN = C.plain
const K = C.collisions
const SHELF = C.arcs.platform
const FLOW_SALT = 0xe501
const STREAK_SALT = 0xe502
const EDGE_SALT = 0xe503
const SHORE_SALT = 0xe504
const RELIEF_SALT = 0xe505
const PLAIN_SALT = 0xe506
const HIGH_SALT = 0xe507
const SEA_SALT = 0xe508
const TRENCH_SALT = 0xe509
const PLATFORM_SALT = 0xe50a
const COLLISION_SALT = 0xe50b
const DEFAULT_ROUGHNESS = 0.4

function collisions({ mesh, seed, inlandKm }: PlanCollisionsParams): Track[] {
	const rng = RNG.makeRng((seed ^ COLLISION_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const tracks: Track[] = []
	const taken: Vec3[] = []
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0) landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
	for (let i = Math.round(landKm2 / K.landKm2); i > 0; i--) {
		const track = SEA_LINES.longest({
			rng,
			shape: K.line,
			openAt: (at) =>
				taken.reduce(
					(least, other) =>
						Math.min(least, SWELLS.apartKm({ a: at, b: other }) - K.apartKm),
					Math.min(K.openKm, inlandKm[nearest(at)] - K.inlandKm),
				),
		})
		if (!track || track.lengthKm < K.leastKm) break
		tracks.push(track)
		taken.push(
			...track.points.filter((_, k) => k % 8 === 0).map(({ at }) => at),
		)
	}
	return tracks
}

function sutureRange(track: Track): Range {
	const count = Math.max(4, Math.round(track.lengthKm / K.nodeKm))
	const crest = (values: readonly number[]) =>
		Array.from({ length: count + 1 }, (_, i) => values[i % values.length])
	return {
		strip: false,
		coastal: false,
		track,
		halfKm: crest(K.halfKm),
		topKm: crest(K.topKm),
	}
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: EarlyGroundParams): EarlyGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const seas = landCoverage > 0.5
	const rough = roughness / DEFAULT_ROUGHNESS
	const salted = (salt: number) => (seed ^ salt) >>> 0
	const { continents, chains } = EARLY_CONTINENTS.plan({ seed, shape })
	const framed = EARLY_OUTLINE.frame({ mesh, seed, continents })
	const bare = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage: seas
			? 1 - C.continents.share * (1 - landCoverage)
			: C.continents.share * landCoverage,
		extra: {
			inlandKm: new Float32Array(n).fill(-Infinity),
			roomKm: new Float32Array(n),
		},
	})
	const { pieces, buried } = DISTRIBUTED_ISLES.cut({
		mesh,
		arcs: chains.map(
			(track, lane): Chain => ({
				track,
				lane: 10 * lane,
				strips: continents.flatMap(({ front, stripKm }) =>
					front?.chain === track && stripKm ? [stripKm] : [],
				),
			}),
		),
		inlandKm: bare.inlandKm,
	})
	const ridges = EARLY_RIDGES.plan({
		mesh,
		seed,
		inlandKm: bare.inlandKm,
		rifts: continents.flatMap(({ rift }) => (rift ? [rift] : [])),
		chains,
	})
	const isles = EARLY_ISLES.plan({
		mesh,
		seed,
		inlandKm: bare.inlandKm,
		pieces,
		ridges: ridges.map(({ track }) => track),
	})
	const { arcTopKm, ...extra } = DISTRIBUTED_ISLES.field({
		mesh,
		pieces: [...pieces, ...isles.trails],
		isles: { arcIsles: isles.arcIsles, slivers: [] },
	})
	const outline = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage,
		extra,
	})
	const { roomKm } = outline
	if (!seas)
		for (const { arc, track, alongKm, acrossKm } of pieces)
			for (let r = 0; r < n; r++) {
				if (acrossKm[r] === Infinity) continue
				const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
				const own = continents[outline.owner[r]]?.front?.chain === arc.track
				outline.apartKm[r] = Math.min(
					outline.apartKm[r],
					own && beyond === 0
						? acrossKm[r] - C.trench.coastKm
						: Math.hypot(acrossKm[r], beyond) - C.trench.openKm,
				)
			}
	const inner = seas ? collisions({ mesh, seed, inlandKm: bare.inlandKm }) : []
	if (seas)
		for (let r = 0; r < n; r++) outline.apartKm[r] -= C.continents.neckKm
	const sutures = [...buried, ...inner]
	const ranges = DISTRIBUTED_HIGHLANDS.frame({
		mesh,
		ranges: [
			...continents.flatMap(({ ranges: own }) =>
				own.filter(({ coastal }) => coastal || !seas),
			),
			...sutures.map(sutureRange),
		],
	})
	const heading = FLOW.heading({
		mesh,
		seed: salted(FLOW_SALT),
		belts: FLOW_GUIDE.field({
			mesh,
			guides: [
				...ranges.map(({ strand: { track }, alongKm, acrossKm }) => ({
					track,
					alongKm,
					acrossKm,
					reachKm: G.rangeReachKm,
					angle: 0,
				})),
				...framed.flatMap(({ strands }) =>
					strands.map(({ strand, alongKm, acrossKm }) => ({
						track: strand.track,
						alongKm,
						acrossKm,
						reachKm: Math.max(500, G.bodyReach * strand.halfKm[1]),
						angle: 0,
					})),
				),
				...pieces.map(({ track, alongKm, acrossKm }) => ({
					track,
					alongKm,
					acrossKm,
					reachKm: G.arcReachKm,
					angle: 0,
				})),
				...ridges.map(({ track, alongKm, acrossKm }) => ({
					track,
					alongKm,
					acrossKm,
					reachKm: G.ridgeReachKm,
					angle: G.ridgeAngle,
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
	const paths = FLOW.trace({ mesh, heading, reachKm: S.wide.smearKm })
	const drawn = STREAKS.drawer({ mesh, seed: salted(STREAK_SALT), paths })
	const thin = drawn(S.thin)
	const wide = drawn(S.wide)
	const ragged = drawn(S.ragged)

	const edge = SWELLS.waves({ mesh, seed: salted(EDGE_SALT) })
	const shore = TEXTURE.field({
		mesh,
		seed: salted(SHORE_SALT),
		layer: C.shore.layer,
	})
	const wave = C.shore.smooth
	const front = new Float32Array(n)
	for (const { track, alongKm, acrossKm } of pieces)
		for (let r = 0; r < n; r++)
			front[r] = Math.max(
				front[r],
				MATH.ramp({ range: C.shore.frontReachKm, x: Math.abs(acrossKm[r]) }) *
					MATH.ramp({
						range: [-400, 200],
						x: Math.min(alongKm[r], track.lengthKm - alongKm[r]),
					}),
			)
	const reachAt = (r: number) =>
		Math.min(C.shore.mostKm, roomKm[r]) *
		MATH.lerp({ start: 1, end: C.shore.frontShare, position: front[r] })
	const inlandKm: Float32Array = FLOW.smear({
		paths,
		km: S.edgeSmearKm,
		values: outline.inlandKm.map(
			(inland, r) =>
				inland +
				reachAt(r) *
					(wave.broadShare * edge({ r, km: wave.broadKm, octaves: 2 }) +
						wave.fineShare * edge({ r, km: wave.fineKm, octaves: 2 })),
		),
	}).map(
		(inland, r) =>
			inland +
			Math.min(1, reachAt(r) / 300) * S.tongueKm * ragged[r] +
			rough * C.shore.ampShare * reachAt(r) * shore[r],
	)
	for (let r = 0; r < n; r++) {
		const kept =
			extra.inlandKm[r] - C.arcs.wearKm * Math.max(0, 1 + 2 * ragged[r])
		if (kept > 0) inlandKm[r] = Math.max(inlandKm[r], kept)
	}
	const settle = () =>
		DISTRIBUTED_OUTLINE.settle({
			mesh,
			framed,
			outline,
			inlandKm,
			landCoverage,
		})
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
	const { liftKm, rangeOf } = EARLY_HIGHLANDS.raise({
		mesh,
		ranges,
		inlandKm,
		thin,
		wide,
		patch: Float32Array.from({ length: n }, (_, r) =>
			relief({ r, km: C.lift.ribs.patchKm, octaves: 2 }),
		),
	})
	const trenchKm = TRENCHES.depthKm({
		mesh,
		seed: salted(TRENCH_SALT),
		margins: pieces,
		shape: C.trench,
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
	const coat = TEXTURE.coat({ grains, rough, texture: C.texture })
	const bandKm = EARLY_RIDGES.bandKm({ mesh, seed, ridges, wide, thin })
	const steep = new Float32Array(n).fill(1)
	const platformKm = new Float32Array(n).fill(-Infinity)
	const platformGrain = TRACKS.grain(salted(PLATFORM_SALT))
	for (const { track, alongKm, acrossKm, lane } of pieces)
		for (let r = 0; r < n; r++) {
			const across = acrossKm[r]
			if (Math.abs(across) > SHELF.frameKm) continue
			const inner = Math.min(alongKm[r], track.lengthKm - alongKm[r])
			if (inner < -300) continue
			steep[r] = Math.max(
				steep[r],
				1 + SHELF.steep * MATH.ramp({ range: [520, 260], x: Math.abs(across) }),
				inner > 0 && across < 0 ? C.seabed.seawardSteep : 1,
			)
			const reachKm =
				SHELF.reachKm +
				SHELF.varyKm *
					platformGrain({
						alongKm: alongKm[r],
						acrossKm: 0,
						longKm: SHELF.waveKm,
						wideKm: 1,
						lane,
					}) -
				900 * MATH.ramp({ range: [900, -300], x: inner })
			const behind =
				Math.max(0, across - SHELF.offsetKm) / (reachKm - SHELF.offsetKm)
			const ahead = Math.max(0, SHELF.offsetKm - across) / SHELF.foreKm
			const t = Math.max(0, Math.max(behind, ahead) - SHELF.ragged * ragged[r])
			platformKm[r] = Math.max(
				platformKm[r],
				SHELF.topKm -
					SHELF.fallKm * t ** SHELF.fallPower -
					SHELF.endFallKm * MATH.ramp({ range: SHELF.endKm, x: inner }),
			)
		}
	for (let r = 0; r < n; r++)
		if (extra.inlandKm[r] > outline.inlandKm[r] - 1)
			steep[r] = Math.max(steep[r], C.seabed.isleSteep)
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		if (inland > 0) {
			if (arcTopKm[r] > 0 && extra.inlandKm[r] > 0)
				liftKm[r] = Math.max(
					liftKm[r],
					arcTopKm[r] *
						MATH.ramp({
							range: [0.2, 0.7],
							x: inland / roomKm[r] + 0.14 * thin[r],
						}),
				)
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			liftKm[r] *= coat.liftGain(r)
			const plain = coat.plainKm({
				r,
				km:
					PLAIN.topKm +
					PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 }) +
					PLAIN.streakKm * thin[r],
			})
			heightKm[r] = Math.max(0.02 + 1e-5 * inland, plain * rise + liftKm[r])
			continue
		}
		const outKm =
			-inland *
			Math.max(
				steep[r],
				MATH.within({
					range: C.seabed.shelfVary,
					at: MATH.clamp01(
						0.5 +
							relief({ r, km: C.seabed.shelfWaveKm, octaves: 2 }) +
							0.12 * wide[r],
					),
				}),
			)
		heightKm[r] =
			Math.max(
				SWELLS.seabedKm({
					r,
					outKm,
					grainKm: 0,
					deepGrain: 0,
					relief,
					seabed: C.seabed,
				}),
				Math.min(-0.05, bandKm[r]),
				Math.min(-0.05, platformKm[r]),
			) -
			trenchKm[r] +
			coat.seaKm({ r, outKm })
		heightKm[r] = Math.min(-0.01 - 1e-5 * outKm, heightKm[r])
	}
	const onIsle = (r: number) =>
		inlandKm[r] > 0 && extra.inlandKm[r] > -C.arcs.coastKm
	const nearArc = (r: number) =>
		pieces.some(({ acrossKm }) => Math.abs(acrossKm[r]) < SHELF.frameKm)
	const arcKm = arcTopKm.map((top, r) => (onIsle(r) && nearArc(r) ? top : 0))
	const swellKm = arcTopKm.map((top, r) => (onIsle(r) && !nearArc(r) ? top : 0))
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
	const line = (track: Track) => ({
		track,
		...TRACKS.frame({ mesh, track, reachKm: C.stress.reachKm }),
	})
	return {
		continents,
		pieces,
		ridges,
		collisions: sutures.map(line),
		edges: [...chains, ...inner, ...ridges.map(({ track }) => track)].map(line),
		ranges,
		inlandKm,
		heightKm,
		liftKm,
		trenchKm,
		arcKm,
		bandKm,
		swellKm,
		stretched: new Uint8Array(n),
		rangeOf,
		owner: outline.owner,
		vents: [
			...EARLY_ISLES.place({
				mesh,
				seed,
				inlandKm,
				pieces,
				arcIsles: isles.arcIsles,
			}),
			...EARLY_RIDGES.vents({ mesh, seed, inlandKm, ridges }),
			...isles.vents,
		],
	}
}

export const EARLY_GROUND = { build }
