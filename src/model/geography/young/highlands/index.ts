import { SWELLS } from "@/model/geography/lid/swells"
import type {
	Highlands,
	HighlandsParams,
} from "@/model/geography/young/highlands/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MATH } from "@/model/shared/math/core"

const OUTLINE = YOUNG_CONFIG.outline
const HIGH = YOUNG_CONFIG.highland
const OUTLINE_SALT = 0x70a1
const HEIGHT_SALT = 0x70a2
const SWELL_SALT = 0x70a3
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
	const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage })
	const heightKm = new Float32Array(n)
	const tall = maxElevKm / HIGH.referenceMaxElevKm
	const rough = roughness / DEFAULT_ROUGHNESS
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
				tall * Math.max(0.01, HIGH.topKm * rise + swell + grain * rise)
			continue
		}
		heightKm[r] = SWELLS.seabedKm({
			r,
			outKm: -inland,
			grainKm: grain,
			relief,
			seabed: YOUNG_CONFIG.lowland,
		})
	}
	return { inlandKm, heightKm }
}

export const HIGHLANDS = { build }
