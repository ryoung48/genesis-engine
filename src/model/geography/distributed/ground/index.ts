import { FLOW } from "@/model/geography/deformable-lid/flow"
import { STREAKS } from "@/model/geography/deformable-lid/streaks"
import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { Range } from "@/model/geography/distributed/bodies/types"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type {
	DistributedGround,
	DistributedGroundParams,
	PuddlesParams,
} from "@/model/geography/distributed/ground/types"
import { DISTRIBUTED_HIGHLANDS } from "@/model/geography/distributed/highlands"
import { DISTRIBUTED_ISLES } from "@/model/geography/distributed/isles"
import { PLATE_NET } from "@/model/geography/distributed/net"
import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { STRAITS } from "@/model/geography/distributed/straits"
import { UPWELLINGS } from "@/model/geography/distributed/upwellings"
import { TEXTURE } from "@/model/geography/episodic-lid/texture"
import { TRENCHES } from "@/model/geography/episodic-lid/trenches"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { FLOW_GUIDE } from "@/model/geography/sluggish-lid/flow-guide"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { SPREAD } from "@/model/shared/spread"

const C = DISTRIBUTED_CONFIG
const G = C.guide
const S = C.streaks
const PLAIN = C.plain
const RIDGE = C.arcs.ridge
const FLOW_SALT = 0xd501
const STREAK_SALT = 0xd502
const EDGE_SALT = 0xd503
const SHORE_SALT = 0xd504
const RELIEF_SALT = 0xd505
const PLAIN_SALT = 0xd506
const HIGH_SALT = 0xd507
const SEA_SALT = 0xd508
const TRENCH_SALT = 0xd509
const RIDGE_SALT = 0xd50a
const DEFAULT_ROUGHNESS = 0.4

function puddles({ mesh, heightKm }: PuddlesParams): number[] {
	return SPREAD.components({
		mesh,
		isMember: (r) => heightKm[r] <= 0,
		canConnect: () => true,
	}).cells.flatMap((cells) => {
		const areaKm2 =
			SWELLS.earthKm ** 2 *
			cells.reduce((sum, r) => sum + mesh.regionArea[r], 0)
		return areaKm2 < C.puddles.fromKm2 ? cells : []
	})
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: DistributedGroundParams): DistributedGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const rough = roughness / DEFAULT_ROUGHNESS
	const salted = (salt: number) => (seed ^ salt) >>> 0
	const net = PLATE_NET.plan({ seed })
	const bodies = DISTRIBUTED_BODIES.plan({ seed, shape, arcs: net.arcs })
	const framed = DISTRIBUTED_OUTLINE.frameBodies({ mesh, bodies })
	const bare = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage:
			landCoverage > 0.5
				? 1 - C.bodies.share * (1 - landCoverage)
				: C.bodies.share * landCoverage,
		extra: {
			inlandKm: new Float32Array(n).fill(-Infinity),
			roomKm: new Float32Array(n),
		},
	})
	const { pieces, buried } = DISTRIBUTED_ISLES.cut({
		mesh,
		arcs: net.arcs,
		inlandKm: bare.inlandKm,
	})
	const isles = DISTRIBUTED_ISLES.plan({
		mesh,
		seed,
		inlandKm: bare.inlandKm,
		pieces,
		shape,
	})
	const { arcTopKm, ...extra } = DISTRIBUTED_ISLES.field({
		mesh,
		pieces,
		isles,
	})
	const outline = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage,
		extra,
	})
	const { roomKm } = outline
	const seas = landCoverage > 0.5
	if (!seas)
		for (const { track, alongKm, acrossKm } of pieces)
			for (let r = 0; r < n; r++) {
				if (acrossKm[r] === Infinity) continue
				const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
				outline.apartKm[r] = Math.min(
					outline.apartKm[r],
					Math.hypot(acrossKm[r], beyond) - C.trench.openKm,
				)
			}
	const suture = C.ranges.suture
	const ranges = DISTRIBUTED_HIGHLANDS.frame({
		mesh,
		ranges: [
			...(seas ? [] : bodies.flatMap(({ ranges: own }) => own)),
			...buried.map((track): Range => {
				const count = Math.max(4, Math.round(track.lengthKm / suture.nodeKm))
				const shares = Array.from({ length: count + 1 }, (_, i) =>
					i % suture.passEvery === suture.passEvery - 1
						? suture.pass
						: suture.crests[i % suture.crests.length],
				)
				return {
					strip: false,
					coastal: false,
					track,
					halfKm: shares.map((share) => Math.max(1, share) * suture.halfKm),
					topKm: shares.map(
						(share) => share * (seas ? suture.highKm : suture.topKm),
					),
				}
			}),
		],
	})
	const quiet = net.quiet.map((track) => ({
		track,
		...TRACKS.frame({ mesh, track, reachKm: 2 * G.quietReachKm }),
	}))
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
						reachKm: Math.max(500, G.bodyReach * strand.halfKm[0]),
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
				...quiet.map((line) => ({
					...line,
					reachKm: G.quietReachKm,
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
	const inlandKm: Float32Array = FLOW.smear({
		paths,
		km: S.edgeSmearKm,
		values: outline.inlandKm.map((inland, r) => {
			const reachKm = Math.min(C.shore.mostKm, roomKm[r])
			return (
				inland +
				reachKm *
					(wave.broadShare * edge({ r, km: wave.broadKm, octaves: 2 }) +
						wave.fineShare * edge({ r, km: wave.fineKm, octaves: 2 }))
			)
		}),
	}).map(
		(inland, r) =>
			inland +
			Math.min(1, roomKm[r] / 300) * S.tongueKm * ragged[r] +
			rough * C.shore.ampShare * Math.min(C.shore.mostKm, roomKm[r]) * shore[r],
	)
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
		for (const r of puddles({ mesh, heightKm: inlandKm }))
			inlandKm[r] = C.puddles.inlandKm
		if (!seas) STRAITS.open({ mesh, level: inlandKm, ...C.straits.inland })
		if (pass < C.puddles.passes - 1) settle()
	}

	const relief = SWELLS.waves({ mesh, seed: salted(RELIEF_SALT) })
	const { liftKm, rangeOf } = DISTRIBUTED_HIGHLANDS.raise({
		mesh,
		ranges,
		inlandKm,
		thin,
		wide,
		patch: Float32Array.from({ length: n }, (_, r) =>
			relief({ r, km: C.ranges.ribs.patchKm, octaves: 2 }),
		),
	})
	const trenchKm = TRENCHES.depthKm({
		mesh,
		seed: salted(TRENCH_SALT),
		margins: pieces,
		shape: C.trench,
	})
	const plainGrain = TEXTURE.field({
		mesh,
		seed: salted(PLAIN_SALT),
		layer: PLAIN.layer,
	})
	const highGrain = TEXTURE.field({
		mesh,
		seed: salted(HIGH_SALT),
		layer: C.highland.layer,
	})
	const seaGrain = TEXTURE.field({
		mesh,
		seed: salted(SEA_SALT),
		layer: C.sea.layer,
	})
	const steep = new Float32Array(n).fill(1)
	const ridgeKm = new Float32Array(n).fill(-Infinity)
	const ridgeGrain = TRACKS.grain(salted(RIDGE_SALT))
	for (const { track, alongKm, acrossKm, lane } of pieces)
		for (let r = 0; r < n; r++) {
			const across = acrossKm[r]
			if (Math.abs(across) > 1200) continue
			const inner = Math.min(alongKm[r], track.lengthKm - alongKm[r])
			if (inner < -200) continue
			const near = MATH.ramp({ range: [420, 60], x: Math.abs(across) })
			steep[r] = Math.max(steep[r], 1 + 2.4 * near)
			const top =
				RIDGE.topKm +
				RIDGE.waveAmpKm *
					Math.min(
						0.2,
						ridgeGrain({
							alongKm: alongKm[r],
							acrossKm: 0,
							longKm: RIDGE.waveKm,
							wideKm: 1,
							lane,
						}),
					) -
				3 * MATH.ramp({ range: [300, -200], x: inner })
			const t = Math.max(
				0,
				Math.abs(across - RIDGE.offsetKm) / RIDGE.halfKm - 0.16 * ragged[r],
			)
			ridgeKm[r] = Math.max(ridgeKm[r], top - RIDGE.fallKm * t ** 1.6)
		}
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		if (inland > 0) {
			if (arcTopKm[r] > 0 && extra.inlandKm[r] > 0)
				liftKm[r] = Math.max(
					liftKm[r],
					arcTopKm[r] *
						MATH.ramp({
							range: [0.25, 0.75],
							x: inland / roomKm[r] + 0.12 * thin[r],
						}),
				)
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			liftKm[r] *= Math.exp(rough * C.highland.gain * highGrain[r])
			const plain =
				(PLAIN.topKm +
					PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 }) +
					PLAIN.streakKm * thin[r]) *
				Math.exp(rough * PLAIN.gain * plainGrain[r])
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
				SWELLS.seabedKm({ r, outKm, grainKm: 0, relief, seabed: C.seabed }),
				Math.min(-0.05, ridgeKm[r]),
			) -
			trenchKm[r] +
			rough *
				C.sea.ampKm *
				seaGrain[r] *
				MATH.ramp({ range: C.sea.fadeKm, x: outKm })
		heightKm[r] = Math.min(-0.01 - 1e-5 * outKm, heightKm[r])
	}
	const before = heightKm.slice()
	const upwellings = UPWELLINGS.plan({
		mesh,
		seed,
		inlandKm,
		pieces,
		quiet: net.quiet,
		heading,
	})
	DEFORMABLE_VENTS.raise({
		mesh,
		vents: upwellings,
		streak: ragged.map((value) => C.upwellings.raggedGain * value),
		heightKm,
	})
	const swellKm = heightKm.map((height, r) => height - before[r])
	const arcKm = arcTopKm.map((top, r) =>
		inlandKm[r] > 0 && extra.inlandKm[r] > -C.arcs.coastKm ? top : 0,
	)
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	for (let r = 0; r < n; r++) {
		heightKm[r] -= shoreKm
		if (heightKm[r] > 0) heightKm[r] *= tall
	}
	for (const r of puddles({ mesh, heightKm })) heightKm[r] = 0.01
	return {
		net,
		bodies,
		pieces,
		ranges,
		inlandKm,
		heightKm,
		liftKm,
		trenchKm,
		arcKm,
		swellKm,
		stretched: outline.stretched,
		owner: outline.owner,
		quiet,
		buried: buried.map((track) => ({
			track,
			...TRACKS.frame({ mesh, track, reachKm: C.stress.reachKm }),
		})),
		rangeOf,
		vents: [
			...isles.vents.map(
				(at): EpisodicVent => ({ at, kind: "arc", strike: null }),
			),
			...upwellings.map(
				({ at, kind }): EpisodicVent => ({ at, kind, strike: null }),
			),
		],
	}
}

export const DISTRIBUTED_GROUND = { build }
