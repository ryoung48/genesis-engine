import { FLOW } from "@/model/geography/deformable-lid/flow"
import { STREAKS } from "@/model/geography/deformable-lid/streaks"
import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import { TRENCHES } from "@/model/geography/episodic-lid/trenches"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { DOUBLE_ARCS } from "@/model/geography/sluggish-lid/arcs"
import { CONTINENTS } from "@/model/geography/sluggish-lid/continents"
import { FLOW_GUIDE } from "@/model/geography/sluggish-lid/flow-guide"
import type {
	PuddlesParams,
	SluggishGround,
	SluggishGroundParams,
} from "@/model/geography/sluggish-lid/ground/types"
import { HIGHLANDS } from "@/model/geography/sluggish-lid/highlands"
import { ISLES } from "@/model/geography/sluggish-lid/isles"
import { PLATE_LINES } from "@/model/geography/sluggish-lid/lines"
import { RISES } from "@/model/geography/sluggish-lid/rises"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { SPREAD } from "@/model/shared/spread"

const O = SLUGGISH_CONFIG.outline
const G = SLUGGISH_CONFIG.guide
const S = SLUGGISH_CONFIG.streaks
const PLAIN = SLUGGISH_CONFIG.plain
const X = SLUGGISH_CONFIG.texture
const SEABED = SLUGGISH_CONFIG.seabed
const PUDDLE = SLUGGISH_CONFIG.puddles
const EDGE_SALT = 0x8f61
const FLOW_SALT = 0x8f62
const STREAK_SALT = 0x8f63
const RELIEF_SALT = 0x8f64
const PLAIN_SALT = 0x8f65
const HIGH_SALT = 0x8f66
const SEA_SALT = 0x8f67
const DEFAULT_ROUGHNESS = 0.4
const BELT_FRAME_KM = 4200

function puddles({ mesh, heightKm }: PuddlesParams): number[] {
	return SPREAD.components({
		mesh,
		isMember: (r) => heightKm[r] <= 0,
		canConnect: () => true,
	}).cells.flatMap((cells) => {
		const areaKm2 =
			SWELLS.earthKm ** 2 *
			cells.reduce((sum, r) => sum + mesh.regionArea[r], 0)
		return areaKm2 < PUDDLE.fromKm2 ? cells : []
	})
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: SluggishGroundParams): SluggishGround {
	const n = mesh.numRegions
	const rough = roughness / DEFAULT_ROUGHNESS
	const { landCoverage, continentSizeVariety } = shape
	const bodies =
		landCoverage > 0.5
			? 1 - (1 - landCoverage) / O.bodyShare
			: O.bodyShare * landCoverage
	const plan = CONTINENTS.plan({ mesh, seed, shape })
	const edge = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	const broadKm = O.broadKm * Math.max(1, plan.coastScale)
	let inlandKm: Float32Array = plan.inlandKm.map(
		(inland, r) =>
			inland +
			plan.coastScale * O.broadAmpKm * edge({ r, km: broadKm, octaves: 2 }) +
			plan.coastScale * O.fineAmpKm * edge({ r, km: O.fineKm, octaves: 3 }),
	)
	const settle = () => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage: bodies })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle()
	const belts = (
		landCoverage > 0.5
			? CONTINENTS.fitBelts({ mesh, seed, inlandKm })
			: plan.belts
	).map((belt) => ({
		...belt,
		...TRACKS.frame({ mesh, track: belt.track, reachKm: BELT_FRAME_KM }),
	}))
	const lines = PLATE_LINES.plan({ mesh, seed, inlandKm })
	const heading = FLOW.heading({
		mesh,
		seed: (seed ^ FLOW_SALT) >>> 0,
		belts: FLOW_GUIDE.field({
			mesh,
			guides: [
				...belts.map((belt) => ({
					...belt,
					reachKm: Math.max(1100, G.beltReach * belt.halfKm),
					angle: belt.skew,
				})),
				...lines.trenches.map((line) => ({
					...line,
					reachKm: G.trenchReachKm,
					angle: 0,
				})),
				...lines.ridges.map((line) => ({
					...line,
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
	const isles = ISLES.plan({
		mesh,
		seed,
		inlandKm,
		landCoverage,
		continentSizeVariety,
		lines,
		heading,
	})
	const paths = FLOW.trace({ mesh, heading, reachKm: S.shelfSmearKm })
	const drawn = STREAKS.drawer({
		mesh,
		seed: (seed ^ STREAK_SALT) >>> 0,
		paths,
	})
	const thin = drawn(S.thin)
	const wide = drawn(S.wide)
	const tongue = drawn(S.tongue)
	inlandKm = FLOW.smear({ paths, values: inlandKm, km: S.edgeSmearKm }).map(
		(inland, r) => inland + S.tongueReachKm * tongue[r],
	)
	const roughen = (field: Float32Array, share: number) =>
		TEXTURE.roughenShore({
			mesh,
			seed,
			rough: share * rough,
			shore: X.shore,
			held: () => 0,
			inlandKm: field,
		})
	roughen(inlandKm, 1)
	settle()
	for (let pass = 0; pass < PUDDLE.passes; pass++) {
		for (const r of puddles({ mesh, heightKm: inlandKm }))
			inlandKm[r] = PUDDLE.inlandKm
		settle()
	}
	const shelfKm = FLOW.smear({
		paths,
		values: inlandKm.map((inland) => Math.min(0, inland)),
		km: S.shelfSmearKm,
	})
	const isle = ISLES.field({ mesh, seed, isles, tongue: thin })
	roughen(isle.inlandKm, X.isleShore)
	const { liftKm, beltOf } = HIGHLANDS.raise({
		mesh,
		seed,
		belts,
		inlandKm,
		thin,
		wide,
		rough,
	})
	const riseKm = RISES.raise({
		mesh,
		seed,
		ridges: lines.ridges,
		thin,
		rough,
		shape: SLUGGISH_CONFIG.ridge,
	})
	const trenchKm = TRENCHES.depthKm({
		mesh,
		seed,
		margins: lines.trenches,
		shape: SLUGGISH_CONFIG.trench,
	})
	const relief = SWELLS.waves({ mesh, seed: (seed ^ RELIEF_SALT) >>> 0 })
	const grains = TEXTURE.grains({
		mesh,
		seeds: {
			plain: (seed ^ PLAIN_SALT) >>> 0,
			highland: (seed ^ HIGH_SALT) >>> 0,
			sea: (seed ^ SEA_SALT) >>> 0,
		},
		texture: X,
	})
	for (const kind of ["plain", "highland"] as const)
		grains[kind] = FLOW.smear({
			paths,
			values: grains[kind],
			km: X.landSmearKm,
		})
	const coat = TEXTURE.coat({ grains, rough, texture: X })
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = Math.max(inlandKm[r], isle.inlandKm[r])
		const streak = 0.6 * thin[r] + 0.4 * wide[r]
		if (inland > 0) {
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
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
					rise +
					Math.max(liftKm[r], isle.liftKm[r]),
			)
		} else {
			const outKm = Math.min(-inland, Math.max(0.35 * -inland, -shelfKm[r]))
			const open = MATH.ramp({ range: [900, 1800], x: outKm })
			heightKm[r] =
				SWELLS.seabedKm({
					r,
					outKm:
						outKm *
						MATH.within({
							range: SEABED.shelfVary,
							at: MATH.clamp01(
								0.5 + relief({ r, km: SEABED.shelfWaveKm, octaves: 1 }),
							),
						}),
					grainKm: 0,
					deepGrain: 0,
					relief,
					seabed: SEABED,
				}) +
				rough *
					SEABED.streakKm *
					streak *
					MATH.lerp({ start: 0.5, end: 1, position: open }) *
					MATH.ramp({ range: [60, 500], x: outKm }) +
				coat.seaKm({ r, outKm }) -
				trenchKm[r]
			heightKm[r] = Math.min(-0.01, heightKm[r])
		}
		heightKm[r] = Math.max(heightKm[r], riseKm[r])
	}
	const arcs = DOUBLE_ARCS.plan({ mesh, seed, trenches: lines.trenches })
	const before = heightKm.slice()
	DEFORMABLE_VENTS.raise({ mesh, vents: arcs.shoals, streak: thin, heightKm })
	const arcKm = heightKm.map((height, r) => height - before[r])
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	for (let r = 0; r < n; r++) {
		heightKm[r] -= shoreKm
		if (heightKm[r] > 0) heightKm[r] *= tall
	}
	for (const r of puddles({ mesh, heightKm }))
		heightKm[r] = SLUGGISH_CONFIG.waterline.dryKm
	const vents: Vent[] = [
		...arcs.vents,
		...RISES.vents({
			mesh,
			seed,
			ridges: lines.ridges,
			shape: SLUGGISH_CONFIG.ridge,
		}),
	]
	return {
		inlandKm,
		heightKm,
		liftKm,
		isleKm: isle.inlandKm,
		riseKm,
		trenchKm,
		arcKm,
		beltOf,
		belts,
		lines,
		vents: [
			...vents.map(
				({ at, kind }): EpisodicVent => ({ at, kind, strike: null }),
			),
			...isles.flatMap((spot) =>
				spot.lobes
					.filter(({ vent }) => vent)
					.map(
						({ at }): EpisodicVent => ({
							at,
							kind: "landHotspot",
							strike: null,
						}),
					),
			),
		],
	}
}

export const SLUGGISH_GROUND = { build }
