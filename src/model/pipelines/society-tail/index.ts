import { CHRONICLE } from "@/model/history/chronicle"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { CHRONICLE_SNAPSHOT } from "@/model/pipelines/chronicle-snapshot"
import { DERIVE_PROVINCE_SOCIETY } from "@/model/pipelines/derive-province-society"
import type {
	SocietyTailParams,
	SocietyTailResult,
} from "@/model/pipelines/society-tail/types"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { GenesisNationHierarchy } from "@/model/society/types"
import { URBANIZATION } from "@/model/society/urbanization"

function run({
	mesh,
	params,
	isLand,
	post,
	cache,
	onProgress,
}: SocietyTailParams): SocietyTailResult {
	const societyStart = performance.now()
	const chronicleTimings: StageTiming[] = []
	const chronicle =
		TECH_LEVEL.hasNations({ leaderLevel: params.targetTechLevel }) &&
		post.provinces &&
		post.population
			? CHRONICLE_SNAPSHOT.generate({
					source: post.settlementSource,
					seed: params.seed,
					requestedYear: post.settlementYear,
					habitability: post.population.habitability,
					cache,
					config: CHRONICLE.defaultConfig,
					timings: chronicleTimings,
				})
			: null
	const provinceSociety = DERIVE_PROVINCE_SOCIETY.deriveProvinceSociety({
		isEarthImport: false,
		mesh,
		params,
		post,
		isLand,
		statehood: {
			nations: chronicle?.snapshot.nations,
			mask: chronicle?.snapshot.statehoodMask,
		},
	})
	if (chronicleTimings.length > 0)
		TIMING.append({
			stage: "Chronicle",
			timings: provinceSociety.timings,
			ms: chronicleTimings.reduce((sum, entry) => sum + entry.ms, 0),
			children: chronicleTimings,
		})
	const societyMs = performance.now() - societyStart
	onProgress?.("cultures", 77)

	// Urbanization, development and the route/road network used to be produced
	// by the procedural history sim's init passes. They are one-shot functions
	// of geography, hierarchy and settlement size, so they run here instead.
	const infrastructureStart = performance.now()
	const infrastructureTiming: StageTiming[] = []
	const { provinces, population } = post
	const { nations, landmarks } = provinceSociety
	const leaderLevel = params.targetTechLevel
	const urbanization = TIMING.measure({
		stage: "urbanization",
		timings: infrastructureTiming,
		fn: () => {
			if (!provinces || !nations || !population)
				return {
					urbanPopulation: new Float32Array(provinces?.count ?? 0),
					development: new Float32Array(provinces?.count ?? 0),
				}
			const farming = post.farming
			const wayOfLife = farming
				? FARMING_WAY_OF_LIFE.wayOfLife({
						farming,
						graph: provinces,
						year: population.startYear,
						leaderLevel,
					})
				: null
			const foraging = Uint8Array.from({ length: provinces.count }, (_, p) =>
				wayOfLife &&
				FARMING_WAY_OF_LIFE.foraging({ field: wayOfLife, province: p })
					? 1
					: 0,
			)
			const even = {
				...population,
				techLevel: new Float32Array(provinces.count).fill(leaderLevel),
			}
			const ungoverned: GenesisNationHierarchy = {
				...nations,
				governmentType: undefined,
			}
			const relative = URBANIZATION.computeUrbanization({
				leaderLevel,
				provinces,
				nations: ungoverned,
				population: even,
				techLevel: URBANIZATION.cityLimits({
					nations: ungoverned,
					population: even,
				}),
				foraging,
			})
			population.techLevel.set(
				TECH_LEVEL.assign({
					provinces,
					population: population.population,
					development: URBANIZATION.stateDevelopment({
						provinces,
						sovereign: nations.sovereign,
						development: relative.development,
						urbanPopulation: relative.urbanPopulation,
						migrationWave: population.migrationWave,
					}),
					urbanPopulation: relative.urbanPopulation,
					sovereign: nations.sovereign,
					farming: post.farming,
					year: population.startYear,
					leaderLevel,
				}),
			)
			TECH_LEVEL.capColonies({
				seeds: nations.seeds,
				nationColonizer: nations.nationColonizer,
				techLevel: population.techLevel,
			})
			const waterAccess = post.waterAccess ?? new Uint8Array(provinces.count)
			GOVERNMENT.fix({
				nations,
				colonyRoot: new Int32Array(nations.count).fill(-1),
				techLevel: population.techLevel,
				leadingTechLevel: params.targetTechLevel,
				seed: params.seed,
				waterAccess,
			})
			return URBANIZATION.computeUrbanization({
				leaderLevel,
				provinces,
				nations,
				population,
				techLevel: URBANIZATION.cityLimits({ nations, population }),
				foraging,
			})
		},
	})
	onProgress?.("urbanization", 80)

	const routes =
		provinces && nations && landmarks
			? TIMING.measure({
					stage: "routes",
					timings: infrastructureTiming,
					fn: () =>
						ROUTES.computeRoutes({
							world: {
								mesh,
								params,
								leaderLevel,
								provinces,
								nations,
								landmarks,
								isLand,
							},
							inputs: {
								urbanPopulation: urbanization.urbanPopulation,
								techLevel: population.techLevel,
								settlementRegions: provinceSociety.settlementRegions,
								settlementWaterLandmarks:
									provinceSociety.settlementWaterLandmarks,
								settlementPortRegions: provinceSociety.settlementPortRegions,
								timings: infrastructureTiming,
							},
						}),
				})
			: null
	const routeDetails = infrastructureTiming.filter((entry) =>
		entry.Stage.startsWith("computeRoutes:"),
	)
	const infrastructureStages = infrastructureTiming.filter(
		(entry) => !entry.Stage.startsWith("computeRoutes:"),
	)
	TIMING.attach({
		timings: infrastructureStages,
		stage: "routes",
		children: routeDetails,
	})
	onProgress?.("routes", 85)

	return {
		chronicle,
		provinceSociety,
		urbanPopulation: urbanization.urbanPopulation,
		development: urbanization.development,
		routes,
		societyMs,
		infrastructureMs: performance.now() - infrastructureStart,
		infrastructureStages,
	}
}

export const SOCIETY_TAIL = { run }
