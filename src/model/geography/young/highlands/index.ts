import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import type {
	Highlands,
	HighlandsParams,
} from "@/model/geography/young/highlands/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MATH } from "@/model/shared/math/core"

const OUTLINE = YOUNG_CONFIG.outline
const HIGH = YOUNG_CONFIG.highland
const X = YOUNG_CONFIG.texture
const OUTLINE_SALT = 0x70a1
const HEIGHT_SALT = 0x70a2
const SWELL_SALT = 0x70a3
const PLAIN_SALT = 0x70a4
const HIGH_SALT = 0x70a5
const SEA_SALT = 0x70a6
const DEFAULT_ROUGHNESS = 0.4

function build({
	mesh,
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm,
}: HighlandsParams): Highlands {
	const n = mesh.numRegions
	const inlandKm = SWELLS.outlineKm({
		mesh,
		seed: (seed ^ SWELL_SALT) >>> 0,
		landCoverage,
		landDistribution,
		continentSizeVariety,
		outline: OUTLINE,
	})
	const edge = SWELLS.waves({ mesh, seed: (seed ^ OUTLINE_SALT) >>> 0 })
	const relief = SWELLS.waves({ mesh, seed: (seed ^ HEIGHT_SALT) >>> 0 })
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm * edge({ r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm * edge({ r, km: OUTLINE.fineKm, octaves: 4 })
	const rough = roughness / DEFAULT_ROUGHNESS
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: X.shore,
		held: () => 0,
		inlandKm,
	})
	const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage })
	const heightKm = new Float32Array(n)
	const tall = maxElevKm / HIGH.referenceMaxElevKm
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
	for (let r = 0; r < n; r++) {
		inlandKm[r] -= shore
		const inland = inlandKm[r]
		const grain =
			rough * HIGH.roughAmpKm * relief({ r, km: HIGH.roughKm, octaves: 3 })
		if (inland > 0) {
			const rise = 1 - Math.exp(-((inland / HIGH.riseKm) ** HIGH.risePower))
			const swell =
				HIGH.swellAmpKm *
				relief({ r, km: HIGH.swellKm, octaves: 3 }) *
				MATH.ramp({ range: HIGH.swellFromKm, x: inland })
			heightKm[r] =
				tall *
				Math.max(
					0.01,
					coat.plainKm({ r, km: HIGH.topKm * rise + swell + grain * rise }),
				)
			continue
		}
		heightKm[r] = Math.min(
			-0.01,
			SWELLS.seabedKm({
				r,
				outKm: -inland,
				grainKm: grain,
				deepGrain: rough * X.sea.basin * grains.sea[r],
				relief,
				seabed: YOUNG_CONFIG.lowland,
			}) + coat.seaKm({ r, outKm: -inland }),
		)
	}
	return { inlandKm, heightKm }
}

export const HIGHLANDS = { build }
