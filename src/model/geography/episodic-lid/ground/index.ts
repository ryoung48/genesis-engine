import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import { CONTINENTS } from "@/model/geography/episodic-lid/continents"
import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	BasinParams,
	EpisodicGround,
	EpisodicGroundParams,
	NearFrontParams,
} from "@/model/geography/episodic-lid/ground/types"
import { ISLES } from "@/model/geography/episodic-lid/isles"
import { MARGINS } from "@/model/geography/episodic-lid/margins"
import { OFFSHOOTS } from "@/model/geography/episodic-lid/offshoots"
import { MARGIN_RANGES } from "@/model/geography/episodic-lid/ranges"
import { SHORES } from "@/model/geography/episodic-lid/shores"
import { SPREADING } from "@/model/geography/episodic-lid/spreading"
import { SUTURES } from "@/model/geography/episodic-lid/sutures"
import { TRENCHES } from "@/model/geography/episodic-lid/trenches"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import { ISLANDS } from "@/model/geography/lid/islands"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import { MATH } from "@/model/shared/math/core"
import { SPREAD } from "@/model/shared/spread"

const PLAIN = EPISODIC_CONFIG.plain
const X = EPISODIC_CONFIG.texture
const B = EPISODIC_CONFIG.basins
const S = EPISODIC_CONFIG.spreading
const SEABED = EPISODIC_CONFIG.seabed
const RELIEF_SALT = 0x7e73
const ISLAND_SALT = 0x7e74
const BASIN_SALT = 0x7e75
const STREAK_SALT = 0x7e76
const SEA_SALT = 0x7e7e
const PLAIN_SALT = 0x7e7f
const HIGH_SALT = 0x7e80
const DEFAULT_ROUGHNESS = 0.4
const RANGE_ROOM_KM = 1100

function nearFront({ region: r, margins }: NearFrontParams): number {
	return margins.reduce(
		(most, { alongKm, acrossKm, track, insetKm }) =>
			Math.max(
				most,
				MATH.ramp({
					range: X.shore.frontEndKm,
					x: Math.min(alongKm[r], track.lengthKm - alongKm[r]),
				}) *
					(1 -
						MATH.ramp({
							range: X.shore.frontReachKm,
							x: acrossKm[r] - insetKm,
						})),
			),
		0,
	)
}

function basins({
	mesh,
	seed,
	inlandKm,
	margins,
	swell,
	swellKm,
	seaGrain,
}: BasinParams): Float32Array {
	const n = mesh.numRegions
	const wave = SWELLS.waves({ mesh, seed: (seed ^ BASIN_SALT) >>> 0 })
	const pull = new Float32Array(n)
	for (const { alongKm, acrossKm, track } of margins)
		for (let r = 0; r < n; r++) {
			if (acrossKm[r] === Infinity) continue
			const beyond =
				Math.max(-alongKm[r], alongKm[r] - track.lengthKm) +
				B.endAmpKm * wave({ r, km: B.endWaveKm, octaves: 3 })
			const fade = 1 - MATH.ramp({ range: B.pastEndKm, x: beyond })
			const across = acrossKm[r]
			pull[r] +=
				fade *
				(across < 130
					? B.nearTrench * (1 - MATH.clamp01(-across / B.trenchReachKm))
					: -B.behindArc * (1 - MATH.clamp01(across / B.behindKm)))
		}
	if (swell)
		for (let r = 0; r < n; r++)
			if (swell.acrossKm[r] !== Infinity) {
				const along = swell.alongKm[r]
				const beyond = Math.max(-along, along - swell.track.lengthKm, 0)
				const km = Math.hypot(swell.acrossKm[r], beyond)
				pull[r] += B.nearRidge * (1 - MATH.clamp01(km / B.ridgeReachKm) ** 2)
			}
	let sea = 0
	const soft = SPREAD.neighbourAverage({
		mesh,
		field: pull,
		include: new Uint8Array(n).fill(1),
		passes: B.softPasses,
	})
	const field = soft.map((value, r) => {
		if (inlandKm[r] > 0 || swellKm[r] > 0) return -Infinity
		sea += mesh.regionArea[r]
		return (
			value +
			wave({ r, km: B.waveKm, octaves: 2 }) +
			B.ragged * wave({ r, km: B.raggedKm, octaves: 3 }) -
			X.sea.basin * seaGrain[r] -
			B.landWeight *
				(1 - MATH.ramp({ range: B.landFadeKm, x: -inlandKm[r] })) *
				(value > 0 ? 1 - Math.min(1, value / B.nearTrench) : 1)
		)
	})
	const level = SWELLS.shoreLevel({
		mesh,
		inlandKm: field,
		landCoverage: (B.share * sea) / (4 * Math.PI),
	})
	return field.map((value) =>
		MATH.smoothstep({ edge0: level - B.edge, edge1: level + B.edge, x: value }),
	)
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: EpisodicGroundParams): EpisodicGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const rough = roughness / DEFAULT_ROUGHNESS
	const { inlandKm, sliverKm } = CONTINENTS.outline({ mesh, seed, ...shape })
	const settle = () => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle()
	const fronts = MARGINS.plan({ mesh, seed, inlandKm })
	SHORES.shape({ mesh, seed, margins: fronts, inlandKm })
	settle()
	const margins = [
		...fronts,
		...MARGINS.planCurls({ mesh, seed, inlandKm, margins: fronts }),
	]
	const islands = ISLANDS.place({
		mesh,
		seed: (seed ^ ISLAND_SALT) >>> 0,
		inlandKm: inlandKm.map((inland, r) =>
			margins.reduce(
				(most, { alongKm, acrossKm, track }) =>
					acrossKm[r] === Infinity ||
					alongKm[r] < -900 ||
					alongKm[r] > track.lengthKm + 900
						? most
						: Math.max(most, 1200 - Math.abs(acrossKm[r])),
				inland,
			),
		),
		landCoverage,
		shape: EPISODIC_CONFIG.islands,
	})
	const offshore = ISLES.shoreKm({ mesh, seed, islands })
	for (let r = 0; r < n; r++)
		inlandKm[r] = Math.max(inlandKm[r], offshore[r], sliverKm[r])
	for (let pass = 0; pass < 2; pass++) {
		SHORES.shape({ mesh, seed, margins, inlandKm })
		SHORES.addIslands({ mesh, seed, margins, inlandKm })
		settle()
	}
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: X.shore,
		held: (region) => nearFront({ region, margins }),
		inlandKm,
	})
	settle()
	for (const r of LAGOONS.smallSeas({
		mesh,
		least: 1,
		isWet: (region) => inlandKm[region] <= 0,
	}))
		inlandKm[r] = 1 - inlandKm[r]
	const swell = SPREADING.plan({ mesh, seed, inlandKm, margins })
	const swellKm = swell
		? SPREADING.bandKm({ mesh, seed, swell })
		: new Float32Array(n).fill(-Infinity)
	const patches = SPREADING.vents({ mesh, seed, inlandKm, margins, swell })
	const grains = TEXTURE.grains({
		mesh,
		seeds: {
			plain: (seed ^ PLAIN_SALT) >>> 0,
			highland: (seed ^ HIGH_SALT) >>> 0,
			sea: (seed ^ SEA_SALT) >>> 0,
		},
		texture: X,
	})
	const coat = TEXTURE.coat({ grains, rough, texture: X })
	const seaGrain = grains.sea
	for (let r = 0; r < n; r++) swellKm[r] += rough * X.sea.swellKm * seaGrain[r]
	const deep = basins({
		mesh,
		seed,
		inlandKm,
		margins,
		swell,
		swellKm,
		seaGrain,
	})
	const trenchKm = TRENCHES.depthKm({
		mesh,
		seed,
		margins,
		shape: EPISODIC_CONFIG.trench,
	}).map(
		(depth, r) =>
			depth *
			Math.min(
				X.sea.trenchMost,
				Math.exp(-rough * X.sea.trenchGain * seaGrain[r]),
			),
	)
	const sutures = SUTURES.plan({ mesh, seed, inlandKm, margins })
	const planned = FOLDS.planRidges({
		mesh,
		seed,
		inlandKm: inlandKm.map((inland, r) =>
			fronts.reduce(
				(room, { alongKm, acrossKm, track, insetKm }) =>
					acrossKm[r] === Infinity ||
					alongKm[r] < 0 ||
					alongKm[r] > track.lengthKm
						? room
						: Math.min(room, acrossKm[r] - insetKm - RANGE_ROOM_KM),
				inland,
			),
		),
		islands,
		rifts: [],
		folds: sutures,
		shape: EPISODIC_CONFIG.uplands,
	})
	const folds = [
		...sutures,
		...OFFSHOOTS.grow({
			mesh,
			seed,
			inlandKm,
			folds: planned.slice(sutures.length),
		}),
	]
	const { liftKm, foldOf } = FOLDS.raise({
		mesh,
		folds,
		inlandKm,
		rough,
		grain: FOLDS.grainOf(seed),
	})
	const ranges = MARGIN_RANGES.raise({ mesh, seed, margins, inlandKm, rough })
	const relief = SWELLS.waves({ mesh, seed: (seed ^ RELIEF_SALT) >>> 0 })
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const steep = new Float32Array(n).fill(1)
	for (const { alongKm, acrossKm, track, insetKm } of margins)
		for (let r = 0; r < n; r++)
			if (
				alongKm[r] > 0 &&
				alongKm[r] < track.lengthKm &&
				acrossKm[r] < insetKm + 100
			)
				steep[r] = MATH.lerp({
					start: 1,
					end: EPISODIC_CONFIG.trench.forearcSteep,
					position: MATH.ramp({ range: [-700, -200], x: acrossKm[r] }),
				})
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const grain =
			rough * PLAIN.roughAmpKm * relief({ r, km: PLAIN.roughKm, octaves: 3 })
		if (inland > 0) {
			if (ranges.liftKm[r] > liftKm[r]) {
				foldOf[r] = -1
				liftKm[r] = ranges.liftKm[r]
			} else if (foldOf[r] >= 0) ranges.ofMargin[r] = -1
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			const roll =
				PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 })
			liftKm[r] *= coat.liftGain(r)
			const plain = coat.plainKm({ r, km: PLAIN.topKm + roll + grain })
			heightKm[r] = tall * Math.max(0.01, plain * rise + liftKm[r])
			continue
		}
		const outKm =
			-inland *
			Math.max(
				steep[r],
				MATH.within({
					range: SEABED.shelfVary,
					at: MATH.clamp01(
						0.5 + 1.2 * relief({ r, km: SEABED.shelfWaveKm, octaves: 2 }),
					),
				}),
			)
		const raised = MATH.ramp({ range: S.edgeKm, x: swellKm[r] })
		heightKm[r] =
			SWELLS.seabedKm({
				r,
				outKm,
				grainKm: grain,
				deepGrain: 0,
				relief,
				seabed: SEABED,
			}) -
			B.depthKm *
				deep[r] *
				(1 - raised) *
				MATH.ramp({ range: [150, 700], x: outKm }) -
			trenchKm[r]
		heightKm[r] = Math.min(-0.01, heightKm[r] + coat.seaKm({ r, outKm }))
	}
	const streaks = SWELLS.waves({ mesh, seed: (seed ^ STREAK_SALT) >>> 0 })
	DEFORMABLE_VENTS.raise({
		mesh,
		vents: [...patches.vents, ...patches.bare],
		streak: Float32Array.from(
			{ length: n },
			(_, r) => 2.4 * streaks({ r, km: 260, octaves: 2 }),
		),
		heightKm,
	})
	return {
		inlandKm,
		heightKm,
		liftKm,
		marginOf: ranges.ofMargin,
		trenchKm,
		swellKm,
		foldOf,
		grain: grains.highland,
		folds,
		sutures: sutures.length,
		margins,
		swell,
		vents: [
			...MARGIN_RANGES.vents({ seed, margins }),
			...patches.vents.map(
				({ at, kind }): EpisodicVent => ({
					at,
					kind,
					strike: null,
				}),
			),
			...folds.flatMap(({ vents }) =>
				vents.map(
					(at): EpisodicVent => ({ at, kind: "landHotspot", strike: null }),
				),
			),
		],
	}
}

export const EPISODIC_GROUND = { build }
