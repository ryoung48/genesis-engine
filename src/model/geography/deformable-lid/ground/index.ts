import { BELTS } from "@/model/geography/deformable-lid/belts"
import { FLOW_CORONAE } from "@/model/geography/deformable-lid/coronae"
import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import { FLOW } from "@/model/geography/deformable-lid/flow"
import type {
	DeformableGround,
	DeformableGroundParams,
	DrawnParams,
	Guides,
	GuidesParams,
	RingKmParams,
	Streaks,
	StreaksParams,
} from "@/model/geography/deformable-lid/ground/types"
import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"

const B = DEFORMABLE_CONFIG.belts
const S = DEFORMABLE_CONFIG.streaks
const H = DEFORMABLE_CONFIG.relief
const G = DEFORMABLE_CONFIG.rings
const EDGE_SALT = 0x6d31
const STREAK_SALT = 0x6d32
const WISP_SALT = 0x6d33
const DEFAULT_ROUGHNESS = 0.4

function even(values: Float32Array): Float32Array<ArrayBuffer> {
	const mean = values.reduce((sum, value) => sum + value, 0) / values.length
	const spread = Math.sqrt(
		values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
	)
	return Float32Array.from(values, (value) => (value - mean) / spread)
}

function guidesOf({ mesh, seed, shape }: GuidesParams): Guides {
	const { landCoverage } = shape
	const belts = BELTS.plan({ seed, ...shape })
	const field = BELTS.field({ mesh, belts })
	const inland = BELTS.inlandFolds({ seed, landCoverage, belts })
	const basinShare = field.nearShare.slice()
	BELTS.guide({ mesh, belts: inland, field })
	const spine = basinShare.map((share, r) => {
		if (inland.length === 0) return 0
		return (
			B.inland.crestGain *
				(field.nearShare[r] > share ? field.nearShare[r] : 0) -
			B.inland.crestEase
		)
	})
	return { field, spine }
}

function streaksOf({ mesh, seed, paths }: StreaksParams): Streaks {
	const grain = SWELLS.waves({ mesh, seed: (seed ^ STREAK_SALT) >>> 0 })
	const drawn = ({ km, smearKm, octaves }: DrawnParams) =>
		even(
			FLOW.smear({
				paths,
				values: Float32Array.from({ length: mesh.numRegions }, (_, r) =>
					grain({ r, km, octaves }),
				),
				km: smearKm,
			}),
		)
	return {
		thin: drawn(S.thin),
		wide: drawn(S.wide),
		tongue: drawn(S.tongue),
		crest: drawn(S.crest),
		deep: drawn(S.deep),
	}
}

function ringKm({ rings, thin, r, floorKm }: RingKmParams): number {
	const t = rings.t[r]
	const strong = 1 - G.breakShare * rings.broken[r]
	let km = floorKm
	for (const { at, width, topKm } of G.rims)
		km +=
			Math.max(0, topKm - km) *
			strong *
			MATH.ramp({ range: G.rimFrom, x: thin }) *
			DISCS.bump({ t, at, width })
	return (
		km -
		G.innerKm * (1 - MATH.ramp({ range: G.innerTo, x: t })) -
		G.moatKm *
			strong *
			MATH.ramp({ range: G.moatFrom, x: thin }) *
			DISCS.bump({ t, at: G.moatAt, width: G.moatWidth })
	)
}

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: DeformableGroundParams): DeformableGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const { field, spine } = guidesOf({ mesh, seed, shape })
	const edge = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	const wisps = SWELLS.waves({ mesh, seed: (seed ^ WISP_SALT) >>> 0 })
	const side = landCoverage > 0.5 ? -1 : 1
	const bodies =
		side > 0 ? H.bodyShare * landCoverage : 1 - H.bodyShare * (1 - landCoverage)
	let inlandKm: Float32Array = field.insideKm.map(
		(inside, r) =>
			side * inside + B.broadAmpKm * edge({ r, km: B.broadKm, octaves: 3 }),
	)
	const settle = () => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage: bodies })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle()
	const coronae = FLOW_CORONAE.plan({ mesh, seed, inlandKm })
	FLOW_CORONAE.clear({ mesh, inlandKm, coronae })
	settle()
	const rings = FLOW_CORONAE.field({ mesh, seed, coronae })
	const heading = FLOW.heading({ mesh, seed, belts: field, rings, coronae })
	const paths = FLOW.trace({
		mesh,
		heading,
		reachKm: Math.max(S.wide.smearKm, S.tongue.smearKm),
	})
	const streaks = streaksOf({ mesh, seed, paths })
	inlandKm = FLOW.smear({ paths, values: inlandKm, km: S.edgeSmearKm }).map(
		(inland, r) => inland + S.tongueReachKm * streaks.tongue[r],
	)
	settle()
	const deepFrom = SWELLS.shoreLevel({
		mesh,
		inlandKm: streaks.deep,
		landCoverage: H.deepShare,
	})
	const tall = maxElevKm / H.referenceMaxElevKm
	const rough = roughness / DEFAULT_ROUGHNESS
	const heightKm = new Float32Array(n)
	const crest = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const thin = streaks.thin[r]
		const wide = streaks.wide[r]
		const streak = MATH.lerp({ start: wide, end: thin, position: S.thinShare })
		if (inland > 0) {
			crest[r] =
				MATH.ramp({
					range: H.crestFrom,
					x:
						H.crestMix.wide * wide +
						H.crestMix.thin * thin +
						streaks.crest[r] +
						spine[r],
				}) * MATH.ramp({ range: H.crestRiseKm, x: inland })
			const shore = Math.exp(-inland / H.plainRiseKm)
			heightKm[r] =
				H.plainKm * (1 - shore) +
				rough *
					((H.landStreakKm + H.shoreStreakKm * shore) * streak +
						H.crestKm * crest[r])
			continue
		}
		const ringed = MATH.ramp({ range: G.shoalFrom, x: rings.t[r] })
		const deep =
			(1 - ringed) *
			MATH.smoothstep({
				edge0: deepFrom - H.deepEdge,
				edge1: deepFrom + H.deepEdge,
				x:
					streaks.deep[r] +
					H.deepRagged.tongue * streaks.tongue[r] +
					H.deepRagged.wide * wide,
			}) *
			MATH.ramp({ range: H.deepOffshoreKm, x: -inland })
		const wisp = MATH.ramp({
			range: H.wispFrom,
			x: wisps({ r, km: H.wispKm, octaves: 2 }),
		})
		const shallowStreakKm = MATH.within({
			range: H.seaStreakKm,
			at: Math.max(ringed, wisp),
		})
		const floorKm =
			-H.shallowKm * (1 - Math.exp(inland / H.shallowFallKm)) -
			H.deepKm * deep +
			rough *
				MATH.lerp({
					start: shallowStreakKm,
					end: H.deepStreakKm,
					position: deep,
				}) *
				streak
		heightKm[r] = ringed > 0 ? ringKm({ rings, thin, r, floorKm }) : floorKm
	}
	const vents = DEFORMABLE_VENTS.plan({
		mesh,
		seed,
		inlandKm,
		crest,
		heading,
		rings,
		coronae,
	})
	DEFORMABLE_VENTS.raise({ mesh, vents, streak: streaks.thin, heightKm })
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	for (let r = 0; r < n; r++) {
		heightKm[r] -= shoreKm
		if (heightKm[r] > 0) heightKm[r] *= tall
	}
	return { inlandKm, heightKm, crest, heading, rings, vents }
}

export const DEFORMABLE_GROUND = { build }
