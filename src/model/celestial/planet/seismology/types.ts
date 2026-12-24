import type { MoonBody } from "@/model/celestial/moons/types"
import type {
	BiosphereProfile,
	HydrosphereProfile,
	OrbitBody,
	OrbitClassification,
	OrbitGroup,
	TemperatureEstimate,
} from "@/model/celestial/orbit-body/types"
import type { ENVIRONMENT } from "@/model/celestial/planet/environment"
import type { SpectralClass } from "@/model/celestial/star/types"
import type { SystemBody } from "@/model/celestial/system/types"

export interface SeedForMoonInput {
	parent: SystemBody
	moon: MoonBody
}

export interface SeismologyProfile {
	residualHeating: number
	tidalHeating: number
	surfaceTidesHeating: number
	totalHeating: number
	regime: "dead" | "low" | "active" | "extreme"
}

export interface SeismologyContext {
	starAgeGyr: number
	starLuminositySol: number
	spectralClass: SpectralClass
	/** Optional hooks for folding each body/moon's theoretical-max surface
	 * tide into totalHeating/regime alongside residual and tidal heating.
	 * Callbacks rather than a direct import of climate/tidal-schedule.ts's
	 * computeSurfaceTidesM/computeMoonSurfaceTidesM, which would otherwise
	 * create a module cycle: tidal-schedule.ts -> orbital-mechanics.ts ->
	 * sol-system.ts -> system-seismology.ts. Omit for callers (e.g.
	 * sol-system.ts's own top-level SOL_SYSTEM_BODIES, which every real
	 * caller re-runs this over anyway once real generation params are known)
	 * that can't supply real numbers yet -- surfaceTidesHeating is then 0. */
	getSurfaceTidesHeatingForBody?: (body: SystemBody) => number
	getSurfaceTidesHeatingForMoon?: (params: SeedForMoonInput) => number
}

export interface SystemSeismologyInput extends SeismologyContext {
	bodies: SystemBody[]
}

export interface SettleSystemInput extends SystemSeismologyInput {
	withTrace: boolean
}

export type ClimateEnvironment = Pick<
	OrbitBody,
	"atmosphere" | "hydrosphereCode" | "hydrosphere" | "greenhouseFactor"
>

export interface SettleClimateInput {
	withTrace: boolean
	world: SystemBody | MoonBody
	environment: ClimateEnvironment
	orbitalDistanceAU: number
	eccentricity: number
	classification: OrbitClassification
	group: OrbitGroup
	seismologyTotal: number
	starAgeGyr: number
	starLuminositySol: number
	seed: number
	/** Earth and every Earth-clone main world come in with a hand-authored
	 * biosphere that must survive unchanged instead of being re-rolled. */
	preset: BiosphereProfile | undefined
}

export interface WorldClimate {
	temperatureEstimate: TemperatureEstimate
	hydrosphereCode: number
	hydrosphere: HydrosphereProfile | undefined
	atmosphere: OrbitBody["atmosphere"]
	biosphere: BiosphereProfile
}

export interface SettledWorld {
	classification: OrbitClassification
	// Rolled again when internal heat changes the classification.
	reclassified: ReturnType<
		typeof ENVIRONMENT.buildClassificationEnvironment
	> | null
	residualHeating: number
	tidalHeating: number
	surfaceTidesHeating: number
	totalHeating: number
	// Before any reclassification. A planet's light and weather use it.
	formed: WorldClimate
	climate: WorldClimate
	habitability: BiosphereProfile
}

export interface SettledBody {
	body: SystemBody
	// Null for an asteroid belt.
	settled: SettledWorld | null
	// In the order of body.moons.
	moons: SettledWorld[]
}

export interface SettleBodyInput {
	withTrace: boolean
	body: SystemBody
	deviation: number
	context: SeismologyContext
}

export interface SettleMoonInput extends SeedForMoonInput {
	withTrace: boolean
	deviation: number
	context: SeismologyContext
}

export interface DescribeCloudCoverInput {
	landCoverage: number
	climate: WorldClimate
}

export interface DescribeBodyInput {
	body: SystemBody
	settled: SettledWorld | null
	moons: MoonBody[]
	starAgeGyr: number
	starLuminositySol: number
}

export interface DescribeMoonInput extends SeedForMoonInput {
	settled: SettledWorld
	starAgeGyr: number
	starLuminositySol: number
}
