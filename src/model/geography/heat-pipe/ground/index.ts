import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import type { FramedBody } from "@/model/geography/distributed/outline/types"
import type {
	HeatPipeGround,
	HeatPipeGroundParams,
} from "@/model/geography/heat-pipe/ground/types"
import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import { HOTSPOTS } from "@/model/geography/heat-pipe/hotspots"
import type { Vent } from "@/model/geography/heat-pipe/hotspots/types"
import { HEAT_PIPE_LANDS } from "@/model/geography/heat-pipe/lands"
import { LAVA_LAKES } from "@/model/geography/heat-pipe/lava-lakes"
import { UPLIFTED_RIDGES } from "@/model/geography/heat-pipe/ridges"
import { DISCS } from "@/model/geography/lid/discs"
import { LID_DOMES } from "@/model/geography/lid/domes"
import type { DomeForm } from "@/model/geography/lid/domes/types"
import { PUDDLES } from "@/model/geography/lid/puddles"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import { MATH } from "@/model/shared/math/core"

const C = HEAT_PIPE_CONFIG
const PLAIN = C.plain
const EDGE_SALT = 0xf501
const RELIEF_SALT = 0xf502
const PLAIN_SALT = 0xf503
const HIGH_SALT = 0xf504
const SEA_SALT = 0xf505
const DEFAULT_ROUGHNESS = 0.4
const FAR_KM = Math.PI * SWELLS.earthKm

function build({
	mesh,
	seed,
	roughness,
	maxElevKm,
	...shape
}: HeatPipeGroundParams): HeatPipeGround {
	const n = mesh.numRegions
	const { landCoverage } = shape
	const seas = landCoverage > 0.5
	const rough = roughness / DEFAULT_ROUGHNESS
	const salted = (salt: number) => (seed ^ salt) >>> 0
	const edge = SWELLS.waves({ mesh, seed: salted(EDGE_SALT) })
	const relief = SWELLS.waves({ mesh, seed: salted(RELIEF_SALT) })
	const lands = HEAT_PIPE_LANDS.plan({ seed, shape })
	const framed = lands.map(
		(body): FramedBody => ({
			body,
			strands: body.strands.map((strand) =>
				DISTRIBUTED_OUTLINE.frameStrand({ mesh, strand, reachKm: FAR_KM }),
			),
			limitKm: new Float32Array(n).fill(Infinity),
		}),
	)
	const bare = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage,
		extra: {
			inlandKm: new Float32Array(n).fill(-Infinity),
			roomKm: new Float32Array(n),
		},
	})
	const isles = HOTSPOTS.place({
		mesh,
		seed,
		inlandKm: bare.inlandKm,
		landCoverage,
		capes: lands.flatMap(({ capes }) => capes),
	})
	const extra = HOTSPOTS.field({ mesh, isles, edge })
	const outline = DISTRIBUTED_OUTLINE.draw({
		mesh,
		framed,
		landCoverage,
		extra,
	})
	const { inlandKm, owner } = outline
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: C.shore,
		held: (r) => (owner[r] < 0 ? 1 : 0),
		inlandKm,
	})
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
		settle()
	}
	const nearest = DISCS.nearest(mesh)
	const belts = seas
		? UPLIFTED_RIDGES.fit({ mesh, seed, inlandKm })
		: lands.flatMap(({ belts: own }) => own)
	const beltGapKm = UPLIFTED_RIDGES.gapKm({
		mesh,
		belts,
		reachKm: C.shields.beltGapKm,
	})
	const vented = isles.filter(({ vent }) => vent)
	const placed = HOTSPOTS.domes({
		mesh,
		seed,
		inlandKm,
		owner,
		lands,
		beltGapKm,
		taken: vented.map(({ at }) => at),
	})
	const ridges = UPLIFTED_RIDGES.plan({
		seed,
		belts,
		inlandAt: (at) => inlandKm[nearest(at)],
	})
	const { lakes, rims, vents } = LAVA_LAKES.plan({
		mesh,
		seed,
		inlandKm,
		owner,
		lands,
		beltGapKm,
		ventsAt: placed.vents.map(({ at }) => at),
		lanes: ridges.length,
	})
	const folds = [...ridges, ...rims]
	const { liftKm: ridgeKm, foldOf } = FOLDS.raise({
		mesh,
		folds,
		inlandKm,
		rough,
		grain: FOLDS.grainOf(seed),
	})
	const domes: DomeForm[] = [
		...placed.domes,
		...isles
			.filter(({ peakKm }) => peakKm > 0)
			.map(({ at, axis, stretch, radiusKm, peakKm }) => ({
				at,
				axis,
				stretch,
				peakKm,
				reachKm: C.hotspots.domeShare * radiusKm,
			})),
	]
	const { liftKm: domeKm, domeOf } = LID_DOMES.raise({
		mesh,
		domes,
		inlandKm,
		relief,
		rough,
		shape: C.shields.dome,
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
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		if (inland > 0) {
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			const gain = coat.liftGain(r)
			domeKm[r] *= gain
			ridgeKm[r] *= gain
			const plain = coat.plainKm({
				r,
				km:
					PLAIN.topKm +
					PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 }),
			})
			heightKm[r] =
				tall *
				Math.max(0.01 + 1e-5 * inland, plain * rise + domeKm[r] + ridgeKm[r])
			continue
		}
		const outKm =
			-inland *
			MATH.within({
				range: C.seabed.shelfVary,
				at: MATH.clamp01(
					0.5 + relief({ r, km: C.seabed.shelfWaveKm, octaves: 2 }),
				),
			})
		heightKm[r] = Math.min(
			-0.01 - 1e-5 * outKm,
			SWELLS.seabedKm({
				r,
				outKm,
				grainKm: 0,
				deepGrain: 0,
				relief,
				seabed: C.seabed,
			}) + coat.seaKm({ r, outKm }),
		)
	}
	return {
		lands,
		owner,
		inlandKm,
		heightKm,
		domeKm,
		domeOf,
		ridgeKm,
		foldOf,
		belts,
		domes,
		folds,
		lakes,
		lava: LAVA_LAKES.field({ mesh, lakes, edge }),
		vents: [
			...placed.vents,
			...vented.map(
				({ at, drowned }): Vent => ({
					at,
					kind: drowned ? "drowned" : "hotspot",
				}),
			),
			...vents,
		],
	}
}

export const HEAT_PIPE_GROUND = { build }
