import { COARSE_PLATES } from "@/model/geography/tectonics/coarse-plates"
import { COLLISION } from "@/model/geography/tectonics/collision"
import { GEOLOGIC_RECORD } from "@/model/geography/tectonics/geologic-record"
import { PLATE_MOTION } from "@/model/geography/tectonics/plate-motion"
import { PLATES } from "@/model/geography/tectonics/plates"
import { SUPER_PLATES } from "@/model/geography/tectonics/super-plates"
import type {
	BoundaryInfo,
	DistanceFields,
	GenesisTerrainFeatures,
} from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import { ARC_CRUST } from "@/model/geography/terrain/arc-crust"
import { CRATERS } from "@/model/geography/terrain/craters"
import { EARTHQUAKES } from "@/model/geography/terrain/earthquakes"
import { ELEVATION } from "@/model/geography/terrain/elevation"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { LANDMARKS } from "@/model/geography/terrain/landmarks"
import { SEA_LEVEL } from "@/model/geography/terrain/sea-level"
import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import { TSUNAMIS } from "@/model/geography/terrain/tsunamis"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import { MESH } from "@/model/mesh"
import { DERIVE_PROVINCE_SOCIETY } from "@/model/pipelines/derive-province-society"
import type {
	ApplyPeakCompressionParams,
	FinishGenerationParams,
	GenerateGenesisWorldParams,
	GenerationPreparation,
	GenerationSteps,
	RunActivePathParams,
	SummarizeHotspotExposureParams,
	TectonicPathResult,
} from "@/model/pipelines/generate-world/types"
import { POST_ELEVATION } from "@/model/pipelines/post-elevation"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { TERRAIN_PROCESSING } from "@/model/pipelines/terrain-processing"
import { TERRAIN_PROCESSING_WORKER } from "@/model/pipelines/terrain-processing/worker"
import type { GenesisWorld } from "@/model/pipelines/types"
import { STATS } from "@/model/shared/math/stats"
import { PARALLEL } from "@/model/shared/parallel"
import { RNG } from "@/model/shared/random/rng"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"
import { UNITS } from "@/model/shared/units"
import { ERAS } from "@/model/society/eras"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { GenesisNationHierarchy } from "@/model/society/types"
import { URBANIZATION } from "@/model/society/urbanization"

function applyPeakCompression({ elev, N }: ApplyPeakCompressionParams): void {
	for (let r = 0; r < N; r++) {
		if (elev[r] > 0) elev[r] = Math.pow(elev[r], 0.92)
	}
}

const HOTSPOT_EXPOSURE_THRESHOLD = 0.01

function summarizeHotspotExposure({
	hotspot,
	beforeFloodLand,
	finalLand,
}: SummarizeHotspotExposureParams) {
	let activeCells = 0
	let aboveWaterBeforeFlood = 0
	let aboveWaterAfterFlood = 0
	for (let r = 0; r < hotspot.length; r++) {
		if (hotspot[r] <= HOTSPOT_EXPOSURE_THRESHOLD) continue
		activeCells++
		if (beforeFloodLand[r]) aboveWaterBeforeFlood++
		if (finalLand[r]) aboveWaterAfterFlood++
	}
	return {
		threshold: HOTSPOT_EXPOSURE_THRESHOLD,
		activeCells,
		aboveWaterBeforeFlood,
		aboveWaterAfterFlood,
	}
}

function runActivePath({
	mesh,
	r_plate,
	plateIds,
	coarse,
	params,
	pipelineTiming,
	elevationTiming,
	onProgress,
}: RunActivePathParams): TectonicPathResult {
	// 5. Plate density (ocean: 3.0–3.5, land: 2.4–2.9)
	const plateDensity = new Map<number, number>()
	const densityRng = RNG.createRng({ seed: params.seed + 777 })
	for (const pid of plateIds) {
		const oceanDensity = 3.0 + densityRng.random() * 0.5
		const landDensity = 2.4 + densityRng.random() * 0.5
		plateDensity.set(
			pid,
			coarse.coarsePlateIsOcean.has(pid) ? oceanDensity : landDensity,
		)
	}

	// 6. Build super plates (skip if < 8 plates)
	let superPlateData = null
	if (params.numPlates >= 8) {
		superPlateData = TIMING.measure({
			stage: "super-plates",
			timings: pipelineTiming,
			fn: () =>
				SUPER_PLATES.buildSuperPlates({
					mesh,
					r_plate,
					plateSeeds: plateIds,
					plateVec: coarse.coarsePlateVec,
					plateIsOcean: coarse.coarsePlateIsOcean,
					plateDensity,
				}),
		})
		onProgress?.("super-plates", 12)
	}

	// 7. Collision + stress (dual-layer with super plates)
	const collisionTiming: StageTiming[] = []
	const boundary = TIMING.measure({
		stage: "collision",
		timings: pipelineTiming,
		fn: () =>
			COLLISION.classifyBoundaries({
				mesh,
				r_plate,
				plateSeeds: plateIds,
				plateVec: coarse.coarsePlateVec,
				plateIsOcean: coarse.coarsePlateIsOcean,
				plateDensity,
				superPlateData,
				seed: params.seed,
				spread: 5,
				timing: collisionTiming,
			}),
	})
	onProgress?.("collision", 14)

	TIMING.attach({
		timings: pipelineTiming,
		stage: "collision",
		children: collisionTiming,
	})

	// 8. Distance fields
	const distFields = TIMING.measure({
		stage: "distance-fields",
		timings: pipelineTiming,
		fn: () =>
			ELEVATION.computeDistanceFields({
				mesh,
				r_plate,
				plateIsOcean: coarse.coarsePlateIsOcean,
				boundary,
				seed: params.seed,
			}),
	})
	onProgress?.("distance-fields", 16)

	// 8b. Island-arc and back-arc crust
	const arcRun = TIMING.measure({
		stage: "arc-crust",
		timings: pipelineTiming,
		fn: () =>
			ARC_CRUST.run({
				mesh,
				planetRadiusKm: params.planetRadiusKm,
				seed: params.seed,
				plates: PLATE_MOTION.buildMovingPlates({
					r_plate,
					plateVec: coarse.coarsePlateVec,
					plateIsOcean: coarse.coarsePlateIsOcean,
					plateDensity,
					superPlateData,
				}),
			}),
	})

	// 9. Elevation assignment
	const blendResult = TIMING.measure({
		stage: "elevation",
		timings: pipelineTiming,
		fn: () =>
			ELEVATION.blendElevation({
				mesh,
				r_plate,
				plateVec: coarse.coarsePlateVec,
				plateIsOcean: coarse.coarsePlateIsOcean,
				distFields,
				boundary,
				roughness: params.roughness,
				seed: params.seed,
				planetRadiusKm: params.planetRadiusKm,
				maxElevKm: (params.maxElevation ?? 6000) / 1000,
				maxDepthKm: UNITS.getMaxOceanDepthKm(params.planetRadiusKm),
				arcCrust: arcRun.crust,
				timing: elevationTiming,
			}),
	})
	TIMING.attach({
		timings: pipelineTiming,
		stage: "elevation",
		children: elevationTiming,
	})
	const { elevation, terrainFeatures } = blendResult
	onProgress?.("elevation", 26)

	const tectonics = {
		mesh,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
		r_plate,
		plateVec: coarse.coarsePlateVec,
		plateIsOcean: coarse.coarsePlateIsOcean,
		plateDensity,
		superPlateData,
		featureMask: terrainFeatures!.featureMask,
		arc: arcRun.crust,
		seaAgeMyr: arcRun.seaAgeMyr,
	}

	// 11. Peak compression (Math.pow(elev, 0.92) for positive elevations)
	TIMING.measure({
		stage: "peak-compression",
		timings: pipelineTiming,
		fn: () => {
			applyPeakCompression({ elev: elevation, N: mesh.numRegions })
		},
	})
	onProgress?.("peak-compression", 29)

	return {
		elevation,
		terrainFeatures,
		boundary,
		distFields,
		arcRun,
		tectonics,
	}
}

function* generateGenesisSteps({
	params,
	onProgress,
	onTerrainReady,
}: GenerateGenesisWorldParams): GenerationSteps {
	const startedAt = performance.now()
	PARALLEL.warm()
	const rng = RNG.createRng({ seed: params.seed })
	const pipelineTiming: StageTiming[] = []
	const elevationTiming: StageTiming[] = []
	onProgress?.("Building sphere mesh...", 5)

	// 1. Build hi-res sphere mesh
	const mesh = TIMING.measure({
		stage: "mesh",
		timings: pipelineTiming,
		fn: () =>
			MESH.buildSphereMesh({ n: params.numPoints, jitter: params.jitter, rng }),
	})
	onProgress?.("mesh", 3)

	// Mutable state for the active plate tectonics pipeline
	let elevation: Float32Array
	let plateAssignment: Int32Array
	let boundary: BoundaryInfo
	let distFields: DistanceFields
	let terrainFeatures: GenesisTerrainFeatures | undefined

	// 2. Generate coarse plates on fixed 20K mesh
	onProgress?.("coarse-plates", 5)
	const coarse = TIMING.measure({
		stage: "coarse-plates",
		timings: pipelineTiming,
		fn: () =>
			COARSE_PLATES.generateCoarsePlates({
				seed: params.seed,
				numPlates: params.numPlates,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				landCoverage: params.landCoverage,
			}),
	})

	// 3. Project coarse plates → hi-res mesh with FBM noise perturbation
	onProgress?.("project", 11)
	const r_plate = TIMING.measure({
		stage: "project",
		timings: pipelineTiming,
		fn: () =>
			COARSE_PLATES.projectCoarsePlates({
				mesh,
				coarseMesh: coarse.coarseMesh,
				coarse_r_plate: coarse.coarse_r_plate,
				seed: params.seed,
				numPlates: params.numPlates,
			}),
	})

	// 4. Smooth projected boundaries + reconnect fragments
	const plateIds = Array.from(coarse.coarsePlateSeeds)
	onProgress?.("smooth-plates", 12)
	TIMING.measure({
		stage: "smooth-plates",
		timings: pipelineTiming,
		fn: () => {
			PLATES.smoothAndReconnectPlates({
				mesh,
				r_plate,
				plateSeeds: plateIds,
				numPasses: 3,
			})
		},
	})

	// Build TectonicPlate[] and plateAssignment
	const maxSeedId = plateIds.reduce((m, p) => Math.max(m, p), 0)
	const seedToIdx = new Int32Array(maxSeedId + 1).fill(-1)
	plateIds.forEach((pid, idx) => {
		seedToIdx[pid] = idx
	})

	const plates = plateIds.map((pid, idx) => {
		const pv = coarse.coarsePlateVec.get(pid)!
		return {
			id: idx,
			isOcean: coarse.coarsePlateIsOcean.has(pid),
			pole: pv.pole,
			omega: pv.omega,
			regions: new Set<number>(),
			growthRate: 1,
			growthDir: [0, 0, 0] as [number, number, number],
			dirStrength: 0,
		}
	})
	plateAssignment = new Int32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		const idx = seedToIdx[r_plate[r]]
		plateAssignment[r] = idx !== -1 ? idx : 0
	}
	// 5–11. Active plate tectonics pipeline
	const activePath = runActivePath({
		mesh,
		r_plate,
		plateIds,
		coarse,
		params,
		pipelineTiming,
		elevationTiming,
		onProgress,
	})
	;({ elevation, terrainFeatures, boundary, distFields } = activePath)
	const { arcRun, tectonics } = activePath

	const preparationTimings: StageTiming[] = []
	const preparationStartedAt = performance.now()
	const { terrain, presentTectonics } = yield {
		terrain: { mesh, elevation, params },
		tectonics,
		timings: preparationTimings,
	}
	elevation.set(terrain.elevation)
	const erosion = terrain.erosion
	TIMING.append({
		stage: "terrain-preparation",
		timings: pipelineTiming,
		ms: performance.now() - preparationStartedAt,
		children: preparationTimings,
	})

	const maxElevKm = (params.maxElevation ?? 6000) / 1000
	const maxDepthKm = UNITS.getMaxOceanDepthKm(params.planetRadiusKm)
	const volcanoStamp = TIMING.measure({
		stage: "volcano-edifices",
		timings: pipelineTiming,
		fn: () =>
			PRESENT_TECTONICS.stampVolcanoes({
				present: presentTectonics,
				mesh,
				planetRadiusKm: params.planetRadiusKm,
				seed: params.seed,
				elevation,
				maxElevKm,
				maxDepthKm,
				terrainFeatures,
			}),
	})
	presentTectonics.volcano = volcanoStamp
	const r_hotspot = volcanoStamp.hotspotKm

	// Honor exact coverage extremes after all terrain shaping.
	if (params.landCoverage <= 0) {
		for (let r = 0; r < mesh.numRegions; r++) {
			elevation[r] = Math.min(elevation[r], -0.02)
		}
	} else if (params.landCoverage >= 1) {
		for (let r = 0; r < mesh.numRegions; r++) {
			elevation[r] = Math.max(elevation[r], 0.02)
		}
	}

	// Pre-crater land mask — captures tectonic land/ocean boundary before impacts
	const preCraterLand = new Uint8Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (elevation[r] > 0) preCraterLand[r] = 1
	}

	// Impact craters (applied after all erosion so they stay crisp)
	if (params.craters && params.craters > 0) {
		TIMING.measure({
			stage: "craters",
			timings: pipelineTiming,
			fn: () => {
				CRATERS.applyCraters({
					mesh,
					elevation,
					seed: params.seed,
					intensity: params.craters,
					planetRadiusKm: params.planetRadiusKm,
				})
			},
		})
		onProgress?.("craters", 39)
	}

	const baseElevation = elevation.slice()
	const { elevation: finalElevation, elevation_km } =
		SEA_LEVEL.applySeaLevelToElevation({
			baseElevation,
			maxElevKm,
			maxDepthKm,
			seaLevel: params.seaLevel,
		})
	elevation.set(finalElevation)
	onTerrainReady?.({ mesh, elevation, elevation_km })
	const emergedLand = new Uint8Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (baseElevation[r] <= 0 && elevation_km[r] > 0) emergedLand[r] = 1
	}

	// Final land mask — ocean flood-fill determines which below-sea-level cells
	// are connected to the ocean (become ocean) vs enclosed inland basins (stay land).
	const isLand = new Uint8Array(mesh.numRegions)
	{
		const { adjOffset, adjList } = mesh
		// BFS from all pre-crater ocean cells through any cell with elevation <= 0
		const flooded = new Uint8Array(mesh.numRegions)
		const queue: number[] = []
		for (let r = 0; r < mesh.numRegions; r++) {
			// Seed only from cells that are ocean *after* sea-level adjustment.
			// preCraterLand captures the pre-adjustment boundary; if sea level
			// dropped, some former ocean cells are now above sea level and must
			// not be seeded as flooded (they should become land).
			if (!preCraterLand[r] && elevation[r] <= 0) {
				flooded[r] = 1
				queue.push(r)
			}
		}
		let head = 0
		while (head < queue.length) {
			const r = queue[head++]
			for (let j = adjOffset[r], jEnd = adjOffset[r + 1]; j < jEnd; j++) {
				const nb = adjList[j]
				if (!flooded[nb] && elevation[nb] <= 0) {
					flooded[nb] = 1
					queue.push(nb)
				}
			}
		}
		// Land = above sea level OR below sea level but not reached by ocean flood
		for (let r = 0; r < mesh.numRegions; r++) {
			if (!flooded[r]) isLand[r] = 1
		}
	}
	presentTectonics.record = GEOLOGIC_RECORD.build({
		space: presentTectonics.space,
		crust: presentTectonics.crust,
		seed: params.seed,
		land: WORLD_SAMPLE.gather({
			sample: presentTectonics.sample,
			field: isLand,
		}),
	})
	const finalCoastDist = TIMING.measure({
		stage: "coastDist",
		timings: pipelineTiming,
		fn: () =>
			STATS.computeCoastDistances({
				mesh,
				isLand,
				planetRadiusKm: params.planetRadiusKm,
			}),
	})
	distFields.distCoast = finalCoastDist.distCoast
	distFields.distCoastLand = finalCoastDist.distCoastLand
	onProgress?.("coastDist", 39)

	// 13. Ocean distance (BFS hop count → km)
	const oceanDist = TIMING.measure({
		stage: "oceanDist",
		timings: pipelineTiming,
		fn: () =>
			STATS.computeOceanDistanceBFS({
				mesh,
				isLand,
				planetRadiusKm: params.planetRadiusKm,
			}),
	})
	onProgress?.("oceanDist", 39)
	// 17. Small ocean detection — patches < 0.1% of land become lakes so rivers drain through them
	const smallOcean = new Uint8Array(mesh.numRegions)
	{
		const { adjOffset, adjList } = mesh
		let landCount = 0
		for (let r = 0; r < mesh.numRegions; r++) {
			if (isLand[r]) landCount++
		}
		const minOceanSize = Math.max(1, Math.floor(landCount * 0.001))

		const oceanLabel = new Int32Array(mesh.numRegions).fill(-1)
		let nextLabel = 0
		for (let r = 0; r < mesh.numRegions; r++) {
			if (isLand[r] || oceanLabel[r] >= 0) continue
			const label = nextLabel++
			const oStack = [r]
			oceanLabel[r] = label
			while (oStack.length > 0) {
				const c = oStack.pop()!
				for (let j = adjOffset[c], jEnd = adjOffset[c + 1]; j < jEnd; j++) {
					const nb = adjList[j]
					if (!isLand[nb] && oceanLabel[nb] < 0) {
						oceanLabel[nb] = label
						oStack.push(nb)
					}
				}
			}
		}

		const oceanSize = new Int32Array(nextLabel)
		for (let r = 0; r < mesh.numRegions; r++) {
			if (oceanLabel[r] >= 0) oceanSize[oceanLabel[r]]++
		}

		for (let r = 0; r < mesh.numRegions; r++) {
			if (oceanLabel[r] >= 0 && oceanSize[oceanLabel[r]] < minOceanSize) {
				smallOcean[r] = 1
			}
		}
	}

	// River land mask: isLand + small ocean patches (so rivers drain through them)
	const riverLand = new Uint8Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		riverLand[r] = isLand[r] || smallOcean[r] ? 1 : 0
	}

	// 14–22. Shared post-elevation pipeline (climate → population)
	const terrainMs = performance.now() - startedAt
	const terrainTiming = pipelineTiming.splice(0)
	const post = TIMING.measure({
		stage: "post-pipeline",
		timings: pipelineTiming,
		fn: () =>
			POST_ELEVATION.runPostElevationPipeline({
				mesh,
				elevation,
				elevation_km,
				isLand,
				riverLand,
				distCoast: distFields.distCoast,
				oceanDist,
				params,
				emergedLand,
				tectonicMode: "active" as const,
				boundary,
				distFields,
				volcanoActivity: volcanoStamp.activity,
				terrainFeatures,
				surface: { presentTectonics, erosion },
				onProgress,
			}),
	})
	TIMING.attach({
		timings: pipelineTiming,
		stage: "post-pipeline",
		children: post.timings,
	})
	onProgress?.("post-pipeline", 70)

	// Summarise hotspot exposure using the final isLand (after post-elevation
	// lake clearing) so the stored count stays consistent with world.isLand.
	const hotspotExposure = summarizeHotspotExposure({
		hotspot: r_hotspot,
		beforeFloodLand: preCraterLand,
		finalLand: isLand,
	})

	const societyStart = performance.now()
	const provinceSociety = DERIVE_PROVINCE_SOCIETY.deriveProvinceSociety({
		isEarthImport: false,
		mesh,
		params,
		post,
		isLand,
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
	const techLevel = TECH_LEVEL.averageLevel({ target: params.targetTechLevel })
	const urbanization = TIMING.measure({
		stage: "urbanization",
		timings: infrastructureTiming,
		fn: () => {
			if (!provinces || !nations || !population)
				return {
					urbanPopulation: new Float32Array(provinces?.count ?? 0),
					development: new Float32Array(provinces?.count ?? 0),
				}
			const era = ERAS.eraOf({ techLevel })
			const farming = post.farming
			const wayOfLife = farming
				? FARMING_WAY_OF_LIFE.wayOfLife({
						farming,
						graph: provinces,
						year: population.startYear,
						techLevel,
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
				techLevel: new Float32Array(provinces.count).fill(techLevel),
			}
			const ungoverned: GenesisNationHierarchy = {
				...nations,
				governmentType: undefined,
			}
			const relative = URBANIZATION.computeUrbanization({
				era,
				provinces,
				nations: ungoverned,
				population: even,
				knowledge: URBANIZATION.techKnowledge({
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
					techLevel,
				}),
			)
			const waterAccess = post.waterAccess ?? new Uint8Array(provinces.count)
			const colonyRoot = new Int32Array(nations.count).fill(-1)
			const government = {
				nations,
				techLevel: population.techLevel,
				leadingTechLevel: params.targetTechLevel,
				seed: params.seed,
				waterAccess,
			}
			GOVERNMENT.settle(government)
			if (
				nations.nationColonizer &&
				nations.governmentType &&
				population.contactYear &&
				population.arrivalYear
			)
				COLONIAL.assignColonialRelations({
					seeds: nations.seeds,
					size: nations.size,
					assignment: nations.assignment,
					regionProvince: provinces.regionProvince,
					regionAdjOffset: mesh.adjOffset,
					regionAdjList: mesh.adjList,
					colonialFraction: GOVERNMENT_TABLES.colonialFraction({
						leadingTechLevel: params.targetTechLevel,
					}),
					olderColonyShare: GOVERNMENT_TABLES.olderColonialShare({
						leadingTechLevel: params.targetTechLevel,
					}),
					newestLandShare: COLONIAL.newestLandShare({ techLevel }),
					contactYear: population.contactYear,
					arrivalYear: population.arrivalYear,
					nationColonizer: nations.nationColonizer,
					governmentType: nations.governmentType,
					colonyRoot,
					techLevel: population.techLevel,
					waterAccess,
					provinceSeeds: provinces.seeds,
					r_xyz: mesh.r_xyz,
					maxSpreadRad: PLACEMENT.maxSpreadRad(params.planetRadiusKm),
				})
			GOVERNMENT.fix({ ...government, colonyRoot })
			return URBANIZATION.computeUrbanization({
				era,
				provinces,
				nations,
				population,
				knowledge: URBANIZATION.techKnowledge({ nations, population }),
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
								era: ERAS.eraOf({ techLevel }),
								provinces,
								nations,
								landmarks,
								isLand,
							},
							inputs: {
								urbanPopulation: urbanization.urbanPopulation,
								knowledge: ROUTES.eraKnowledge({
									era: ERAS.eraOf({ techLevel }),
									count: provinces.count,
								}),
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

	const timings: StageTiming[] = []
	const parts: StageTiming[] = []
	TIMING.append({
		stage: "Terrain",
		timings: parts,
		ms: terrainMs,
		children: terrainTiming,
	})
	TIMING.append({
		stage: "Environment",
		timings: parts,
		ms: pipelineTiming[0].ms,
		children: post.timings,
	})
	TIMING.append({
		stage: "Society",
		timings: parts,
		ms: societyMs,
		children: provinceSociety.timings,
	})
	TIMING.append({
		stage: "Infrastructure",
		timings: parts,
		ms: performance.now() - infrastructureStart,
		children: infrastructureStages,
	})
	TIMING.append({
		stage: "Generation",
		timings,
		ms: performance.now() - startedAt,
		children: parts,
	})

	const quakeSeeds = HAZARDS.quakeSeeds({ boundary, oceanic: "full" })
	const faultSegments = EARTHQUAKES.segments({
		mesh,
		boundary,
		seeds: quakeSeeds.seeds,
		base: quakeSeeds.base,
		planetRadiusKm: params.planetRadiusKm,
	})
	const quakeHistory = EARTHQUAKES.history({
		segments: faultSegments,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
	})
	const eruptionHistory = PRESENT_TECTONICS.eruptionHistory({
		present: presentTectonics,
		elevationKm: elevation_km,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
	})
	const tsunamiStart = performance.now()
	const { shore } = post
	const { landmarks: tsunamiLandmarks } = provinceSociety
	const tsunamis =
		shore && tsunamiLandmarks
			? TSUNAMIS.compute({
					mesh,
					elevationKm: elevation_km,
					isLand,
					openWater: LANDMARKS.openWaterMask({
						isLand,
						landmarks: tsunamiLandmarks,
					}),
					relief: shore.relief,
					quakes: EARTHQUAKES.lookback({
						segments: faultSegments,
						planetRadiusKm: params.planetRadiusKm,
						seed: params.seed,
						windows: Object.fromEntries(
							TSUNAMI_CONFIG.quakeClasses.map((quakeClass) => [
								quakeClass,
								TSUNAMI_CONFIG.quakeLookbackYears,
							]),
						),
					}),
					eruptions: eruptionHistory,
					planetRadiusKm: params.planetRadiusKm,
				})
			: TSUNAMIS.empty({ numRegions: mesh.numRegions })
	TIMING.append({
		stage: "Tsunamis",
		timings,
		ms: performance.now() - tsunamiStart,
		children: [],
	})

	return {
		mesh,
		isEarthImport: false,
		plates,
		plateAssignment,
		boundary,
		distFields,
		elevation,
		terrainFeatures,
		arcRun,
		presentTectonics,
		elevation_km,
		params,
		climate: post.climate,
		wind: post.wind,
		windMonthly: post.windMonthly,
		oceanDist,
		rainfall: post.rainfall,
		hazards: post.hazards,
		cycloneRisk: post.cycloneRisk,
		circulationBelts: post.circulationBelts,
		cloudCoverMonthly: post.cloudCoverMonthly,
		tornadoRisk: post.tornadoRisk,
		tidalRange: post.tidalRange,
		tidalSchedule: post.tidalSchedule,
		volcanism: {
			hotspot: r_hotspot,
			hotspotExposure,
			eruptions: eruptionHistory,
		},
		seismicity: {
			quakes: quakeHistory,
		},
		tsunamis,
		climateZones: post.climateZones,
		realClimateZones: post.realClimateZones,
		pastaClimate: post.pastaClimate,
		pastaDebug: post.pastaDebug,
		iceThickness: post.iceThickness,
		iceMinMonthly: post.iceMinMonthly,
		iceMaxMonthly: post.iceMaxMonthly,
		koppenClimate: post.koppenClimate,
		vegetation: post.vegetation,
		realVegetation: post.realVegetation,
		topography: post.topography,
		coastal: post.coastal,
		waterAccess: post.waterAccess,
		riverAccess: post.riverAccess,
		lakeAccess: post.lakeAccess,
		slopeScore: post.slopeScore,
		rock: post.surface?.rock,
		youngKind: post.surface?.youngKind,
		bedrock: post.surface?.bedrock,
		glaciated: post.surface?.glaciated,
		soilFertility: post.surface?.soilFertility,
		soilModifier: post.surface?.soilModifier,
		groundwater: post.groundwater,
		groundwaterStats: post.groundwaterStats,
		shore: post.shore,
		shoreStats: post.shoreStats,
		seabed: post.seabed,
		seabedStats: post.seabedStats,
		karst: post.karst,
		caveSites: post.caveSites,
		karstStats: post.karstStats,
		deposits: post.deposits,
		dtr_annual: post.dtr_annual,
		dtr_monthly: post.dtr_monthly,
		hydrology: post.hydrology,
		rivers: post.rivers,
		isLand,
		riverLand,
		provinces: post.provinces,
		locations: post.locations,
		nations: provinceSociety.nations,
		cultures: provinceSociety.cultures,
		heritages: provinceSociety.heritages,
		religions: provinceSociety.religions,
		religionFamilies: provinceSociety.religionFamilies,
		religionTypes: provinceSociety.religionTypes,
		religionGender: provinceSociety.religionGender,
		landmarks: provinceSociety.landmarks,
		population: post.population,
		farming: post.farming,
		tradeGoods: post.tradeGoods,
		settlementRegions: provinceSociety.settlementRegions,
		settlementWaterLandmarks: provinceSociety.settlementWaterLandmarks,
		settlementPortRegions: provinceSociety.settlementPortRegions,
		routes,
		urbanPopulation: urbanization.urbanPopulation,
		development: urbanization.development,
		oceanCurrents: post.oceanCurrents,
		continentCount: STATS.countContinents({ mesh, isLand }),
		timings,
	}
}

function prepareTectonics(
	preparation: GenerationPreparation,
): PresentTectonics {
	return TIMING.measure({
		stage: "present-tectonics",
		timings: preparation.timings,
		fn: () => PRESENT_TECTONICS.build(preparation.tectonics),
	})
}

function finishGeneration({
	steps,
	prepared,
}: FinishGenerationParams): GenesisWorld {
	const completed = steps.next(prepared)
	if (!completed.done) throw new Error("Unexpected generation preparation step")
	return completed.value
}

function generateGenesisWorld(input: GenerateGenesisWorldParams): GenesisWorld {
	const steps = generateGenesisSteps(input)
	const first = steps.next()
	if (first.done === true) return first.value
	const presentTectonics = prepareTectonics(first.value)
	const terrain = TERRAIN_PROCESSING.compute(first.value.terrain)
	first.value.timings.push(terrain.timing)
	return finishGeneration({ steps, prepared: { terrain, presentTectonics } })
}

async function generateGenesisWorldAsync(
	input: GenerateGenesisWorldParams,
): Promise<GenesisWorld> {
	const worker = TERRAIN_PROCESSING_WORKER.create()
	const steps = generateGenesisSteps(input)
	try {
		const first = steps.next()
		if (first.done === true) return first.value
		worker.start(first.value.terrain)
		await worker.started
		const presentTectonics = prepareTectonics(first.value)
		const response = await worker.result
		if (response.type === "error") throw new Error(response.message)
		const terrain = response.result
		first.value.timings.push(terrain.timing)
		await PARALLEL.ready()
		return finishGeneration({ steps, prepared: { terrain, presentTectonics } })
	} finally {
		worker.cancel()
		PARALLEL.dispose()
		steps.return(undefined)
	}
}

export const GENERATE_WORLD = {
	generateGenesisWorld,
	generateGenesisWorldAsync,
}
