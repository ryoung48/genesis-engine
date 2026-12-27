import type { TectonicType } from "@/model/celestial/orbit-body/types"
import { COARSE_PLATES } from "@/model/geography/tectonics/coarse-plates"
import { COLLISION } from "@/model/geography/tectonics/collision"
import { GEOLOGIC_RECORD } from "@/model/geography/tectonics/geologic-record"
import { PLATE_MOTION } from "@/model/geography/tectonics/plate-motion"
import { PLATES } from "@/model/geography/tectonics/plates"
import { PRESENT_CONFIG } from "@/model/geography/tectonics/present-config"
import { SUPER_PLATES } from "@/model/geography/tectonics/super-plates"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import { ARC_CRUST } from "@/model/geography/terrain/arc-crust"
import { CRATERS } from "@/model/geography/terrain/craters"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import { EARTHQUAKES } from "@/model/geography/terrain/earthquakes"
import { ELEVATION } from "@/model/geography/terrain/elevation"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import { SEA_LEVEL } from "@/model/geography/terrain/sea-level"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { COLONIAL_CULTURE } from "@/model/history/sim/culture/colonial"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { SIM_DERIVE } from "@/model/history/sim/derive"
import { LANGUAGE_AREA } from "@/model/history/sim/language-area"
import { LANGUAGE_SHIFT } from "@/model/history/sim/language-shift"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import { RELIGION_GENDER } from "@/model/history/sim/religion/gender"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { MESH } from "@/model/mesh"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { DEFORMABLE_LID_WORLD } from "@/model/pipelines/deformable-lid-world"
import { DERIVE_PROVINCE_SOCIETY } from "@/model/pipelines/derive-province-society"
import { DISTRIBUTED_WORLD } from "@/model/pipelines/distributed-world"
import { DRIP_PLUME_WORLD } from "@/model/pipelines/drip-plume-world"
import { EARLY_PLATES_WORLD } from "@/model/pipelines/early-plates-world"
import { EPISODIC_LID_WORLD } from "@/model/pipelines/episodic-lid-world"
import type {
	ApplyPeakCompressionParams,
	FinishGenerationParams,
	GenerateGenesisWorldParams,
	GenerationPreparation,
	GenerationSteps,
	RunMaturePathParams,
	SummarizeHotspotExposureParams,
	TectonicPathResult,
} from "@/model/pipelines/generate-world/types"
import { HEAT_PIPE_WORLD } from "@/model/pipelines/heat-pipe-world"
import { POST_ELEVATION } from "@/model/pipelines/post-elevation"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { RIDGE_ONLY_WORLD } from "@/model/pipelines/ridge-only-world"
import { SLUGGISH_LID_WORLD } from "@/model/pipelines/sluggish-lid-world"
import { SQUISHY_LID_WORLD } from "@/model/pipelines/squishy-lid-world"
import { STAGNANT_LID_WORLD } from "@/model/pipelines/stagnant-lid-world"
import { TERRAIN_PROCESSING } from "@/model/pipelines/terrain-processing"
import { TERRAIN_PROCESSING_WORKER } from "@/model/pipelines/terrain-processing/worker"
import type { GenesisWorld } from "@/model/pipelines/types"
import { YOUNG_WORLD } from "@/model/pipelines/young-world"
import { STATS } from "@/model/shared/math/stats"
import { PARALLEL } from "@/model/shared/parallel"
import { RNG } from "@/model/shared/random/rng"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"
import { UNITS } from "@/model/shared/units"
import { LOCATION_GOODS } from "@/model/society/economy/location-goods"
import { MARKETS } from "@/model/society/economy/markets"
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

function landMask(elevation: Float32Array): Uint8Array {
	return Uint8Array.from(elevation, (elev) => (elev > 0 ? 1 : 0))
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

function runMaturePath({
	mesh,
	params,
	pipelineTiming,
	elevationTiming,
	onProgress,
}: RunMaturePathParams): TectonicPathResult {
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
	const plateAssignment = new Int32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		const idx = seedToIdx[r_plate[r]]
		plateAssignment[r] = idx !== -1 ? idx : 0
	}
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
				maxDepthKm: UNITS.getMaxOceanDepthKm(),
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
		plates,
		plateAssignment,
		elevation,
		terrainFeatures,
		boundary,
		distFields,
		arcRun,
		quakeShare: 1,
		prepareTectonics: () => PRESENT_TECTONICS.build(tectonics),
		scar: () => [],
		recordGeology: ({ space, crust, seed, land }) =>
			GEOLOGIC_RECORD.build({
				space,
				crust,
				seed,
				land,
				settings: PRESENT_CONFIG.sediment,
				sinkKm: new Float32Array(crust.numCells),
			}),
	}
}

const PATHS: Record<
	TectonicType,
	(params: RunMaturePathParams) => TectonicPathResult
> = {
	mature: runMaturePath,
	young: YOUNG_WORLD.run,
	dripPlume: DRIP_PLUME_WORLD.run,
	stagnantLid: STAGNANT_LID_WORLD.run,
	squishyLid: SQUISHY_LID_WORLD.run,
	deformableLid: DEFORMABLE_LID_WORLD.run,
	episodicLid: EPISODIC_LID_WORLD.run,
	sluggishLid: SLUGGISH_LID_WORLD.run,
	distributed: DISTRIBUTED_WORLD.run,
	earlyPlates: EARLY_PLATES_WORLD.run,
	heatPipe: HEAT_PIPE_WORLD.run,
	ridgeOnly: RIDGE_ONLY_WORLD.run,
}

function* generateGenesisSteps({
	params,
	onProgress,
	onTerrainReady,
	onRoutesReady,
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

	const path = PATHS[params.worldAge]({
		mesh,
		params,
		pipelineTiming,
		elevationTiming,
		onProgress,
	})
	const { elevation, terrainFeatures, boundary, distFields } = path

	const preparationTimings: StageTiming[] = []
	const preparationStartedAt = performance.now()
	const { terrain, presentTectonics } = yield {
		terrain: { mesh, elevation, params },
		prepareTectonics: path.prepareTectonics,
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
	const maxDepthKm = UNITS.getMaxOceanDepthKm()
	const unscarredLand = landMask(elevation)
	const oldScars = TIMING.measure({
		stage: "impacts",
		timings: pipelineTiming,
		fn: () => path.scar(elevation),
	})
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
	const preCraterLand =
		oldScars.length > 0 ? unscarredLand : landMask(elevation)

	// Impact craters (applied after all erosion so they stay crisp)
	let stampedCraters: StampedCrater[] = oldScars
	if (params.craters && params.craters > 0) {
		const intensity = params.craters
		stampedCraters = [
			...oldScars,
			...TIMING.measure({
				stage: "craters",
				timings: pipelineTiming,
				fn: () =>
					CRATERS.applyCraters({
						mesh,
						elevation,
						seed: params.seed,
						intensity,
						planetRadiusKm: params.planetRadiusKm,
					}),
			}),
		]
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
	// A pocket of sea cut off from the ocean by a single region of land reopens to it through that region, as a lagoon's
	// inlet does; pockets further inland stay enclosed
	INLETS.breach({ mesh, isLand, elevation, elevationKm: elevation_km })
	{
		const { space, sample, crust } = presentTectonics
		presentTectonics.record = path.recordGeology({
			space,
			sample,
			crust,
			seed: params.seed,
			land: WORLD_SAMPLE.gather({ sample, field: isLand }),
			heightKm: WORLD_SAMPLE.gather({ sample, field: elevation_km }),
			craters: oldScars,
		})
	}
	// 17. Small ocean detection — patches < 0.1% of land become lakes so rivers drain through them
	const smallOcean = new Uint8Array(mesh.numRegions)
	{
		const { adjOffset, adjList } = mesh
		const minOceanSize = INLETS.maxPocketRegions(isLand)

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
	distFields.distCoast = post.distances.coast
	onProgress?.("post-pipeline", 70)

	const vents = LANDFORMS.vents({
		sites: presentTectonics.sites,
		edifices: presentTectonics.edifices,
		ventRegion: presentTectonics.volcano?.ventRegion ?? null,
	})
	const landforms = TIMING.measure({
		stage: "landforms",
		timings: pipelineTiming,
		fn: () =>
			post.shore &&
			post.seabed &&
			post.karst &&
			post.caveSites &&
			post.surface &&
			terrainFeatures
				? LANDFORMS.compute({
						mesh,
						seed: params.seed,
						planetRadiusKm: params.planetRadiusKm,
						stampedCraters,
						isLand,
						elevationKm: elevation_km,
						slopeScore: post.slopeScore,
						topography: post.topography,
						featureMask: terrainFeatures.featureMask,
						surface: post.surface,
						climate: post.climate,
						rainfall: post.rainfall,
						rivers: post.rivers,
						shore: post.shore,
						seabed: post.seabed,
						karst: post.karst,
						caveSites: post.caveSites,
						vents,
					})
				: null,
	})

	// Summarise hotspot exposure using the final isLand (after post-elevation
	// lake clearing) so the stored count stays consistent with world.isLand.
	const hotspotExposure = summarizeHotspotExposure({
		hotspot: r_hotspot,
		beforeFloodLand: preCraterLand,
		finalLand: isLand,
	})

	const { provinces, population } = post
	const leaderLevel = params.targetTechLevel
	const wayOfLife =
		provinces && population && post.farming
			? FARMING_WAY_OF_LIFE.wayOfLife({
					farming: post.farming,
					graph: provinces,
					year: population.startYear,
					leaderLevel,
				})
			: null
	const societyStart = performance.now()
	const provinceSociety = DERIVE_PROVINCE_SOCIETY.deriveProvinceSociety({
		isEarthImport: false,
		mesh,
		params,
		post,
		isLand,
		wayOfLife,
	})
	const societyMs = performance.now() - societyStart
	onProgress?.("cultures", 77)

	// Urbanization, development and the route/road network used to be produced
	// by the procedural history sim's init passes. They are one-shot functions
	// of geography, hierarchy and settlement size, so they run here instead.
	const infrastructureStart = performance.now()
	const infrastructureTiming: StageTiming[] = []
	const { nations, landmarks } = provinceSociety
	const colonyRoot = new Int32Array(nations?.count ?? 0).fill(-1)
	const formerColonizer = new Int32Array(nations?.count ?? 0).fill(-1)
	const urbanization = TIMING.measure({
		stage: "urbanization",
		timings: infrastructureTiming,
		fn: () => {
			if (!provinces || !population)
				return {
					urbanPopulation: new Float32Array(provinces?.count ?? 0),
					development: new Float32Array(provinces?.count ?? 0),
				}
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
			const ungoverned: GenesisNationHierarchy | undefined = nations && {
				...nations,
				governmentType: undefined,
			}
			const relative = ungoverned
				? URBANIZATION.computeUrbanization({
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
				: {
						urbanPopulation: new Float32Array(provinces.count),
						development: new Float32Array(provinces.count),
					}
			const sovereign =
				nations?.sovereign ?? new Int32Array(provinces.count).fill(-1)
			population.techLevel.set(
				TECH_LEVEL.assign({
					provinces,
					population: population.population,
					development: URBANIZATION.stateDevelopment({
						provinces,
						sovereign,
						development: relative.development,
						urbanPopulation: relative.urbanPopulation,
						migrationWave: population.migrationWave,
					}),
					urbanPopulation: relative.urbanPopulation,
					sovereign,
					farming: post.farming,
					year: population.startYear,
					leaderLevel,
				}),
			)
			if (!nations) return relative
			const waterAccess = post.waterAccess ?? new Uint8Array(provinces.count)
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
					formerFraction: GOVERNMENT_TABLES.formerColonyFraction({
						leadingTechLevel: params.targetTechLevel,
					}),
					olderFormerShare: GOVERNMENT_TABLES.olderFormerShare({
						leadingTechLevel: params.targetTechLevel,
					}),
					newestLandShare: COLONIAL.newestLandShare({ leaderLevel }),
					contactYear: population.contactYear,
					arrivalYear: population.arrivalYear,
					nationColonizer: nations.nationColonizer,
					governmentType: nations.governmentType,
					formerColonizer,
					colonyRoot,
					techLevel: population.techLevel,
					waterAccess,
					provinceSeeds: provinces.seeds,
					r_xyz: mesh.r_xyz,
					maxSpreadRad: PLACEMENT.maxSpreadRad(params.planetRadiusKm),
				})
			GOVERNMENT.fix({ ...government, colonyRoot })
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

	const { cultures: nativeCultures, heritages: nativeHeritages } =
		provinceSociety
	const nationColonizer = nations?.nationColonizer
	const contactYear = population?.contactYear
	const arrivalYear = population?.arrivalYear
	const colonial =
		provinces &&
		nations &&
		population &&
		nationColonizer &&
		contactYear &&
		arrivalYear &&
		nativeCultures &&
		nativeHeritages
			? TIMING.measure({
					stage: "colonial cultures",
					timings: infrastructureTiming,
					fn: () =>
						COLONIAL_CULTURE.settle({
							cultures: nativeCultures,
							heritages: nativeHeritages,
							nations: {
								...nations,
								nationColonizer: nationColonizer.map((colonizer, nation) =>
									colonizer >= 0 ? colonizer : formerColonizer[nation],
								),
							},
							colonyRoot,
							contactYear,
							arrivalYear,
							startYear: population.startYear,
							population: population.population,
							climateZones: post.climateZones,
							provinces,
							waterAccess: post.waterAccess ?? new Uint8Array(provinces.count),
							r_xyz: mesh.r_xyz,
							planetRadiusKm: params.planetRadiusKm,
							seed: params.seed,
						}),
				})
			: null
	if (colonial) {
		provinceSociety.cultures = colonial.cultures
		provinceSociety.heritages = colonial.heritages
	}

	const markets =
		provinces && nations
			? MARKETS.assign({
					graph: provinces,
					urbanPopulation: urbanization.urbanPopulation,
					provinceNation: nations.sovereign,
				})
			: null
	const routes =
		provinces && nations && landmarks && markets
			? TIMING.measure({
					stage: "routes",
					timings: infrastructureTiming,
					fn: () =>
						ROUTES.computeRoutes({
							onReady: onRoutesReady,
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
								markets,
								settlementRegions: provinceSociety.settlementRegions,
								settlementWaterLandmarks:
									provinceSociety.settlementWaterLandmarks,
								settlementPortRegions: provinceSociety.settlementPortRegions,
								timings: infrastructureTiming,
							},
						}),
				})
			: null
	const languageShift =
		provinces && population && contactYear && nativeCultures && nativeHeritages
			? TIMING.measure({
					stage: "language areas",
					timings: infrastructureTiming,
					fn: () => {
						const areaParams = {
							travel: {
								provinces,
								r_xyz: mesh.r_xyz,
								radiusKm: params.planetRadiusKm,
								topography: post.topography,
								vegetation: post.vegetation,
								coastal: post.coastal,
								riverVisible: post.rivers.visible,
								wayOfLife: wayOfLife ?? undefined,
							},
							routes: routes?.routes ?? [],
							inhabited: Uint8Array.from(population.population, (people) =>
								people > 0 ? 1 : 0,
							),
							cultures: nativeCultures,
							heritages: nativeHeritages,
							population: population.population,
							contactYear,
							startYear: population.startYear,
							seed: params.seed,
						}
						return LANGUAGE_SHIFT.apply({
							params: areaParams,
							areas: LANGUAGE_AREA.compute(areaParams),
						})
					},
				})
			: undefined
	const languages =
		languageShift && colonial
			? COLONIAL_CULTURE.joinLanguages({
					languages: languageShift.languages,
					cultures: colonial.cultures,
					forkParents: colonial.forkParents,
				})
			: languageShift?.languages
	const religionPlacement =
		provinces && population && wayOfLife && nativeCultures && nativeHeritages
			? TIMING.measure({
					stage: "religions",
					timings: infrastructureTiming,
					fn: () =>
						RELIGION_PLACEMENT.place({
							provinces,
							population,
							urbanPopulation: urbanization.urbanPopulation,
							wayOfLife,
							cultures: nativeCultures,
							heritages: nativeHeritages,
							settlerHome: colonial?.diagnostics.settlerHome ?? null,
							routes: routes?.routes ?? [],
							topography: post.topography,
							vegetation: post.vegetation,
							coastal: post.coastal,
							riverVisible: post.rivers.visible,
							r_xyz: mesh.r_xyz,
							planetRadiusKm: params.planetRadiusKm,
							leaderLevel,
							seed: params.seed,
						}),
				})
			: null
	const holySiteStage =
		provinces && population && wayOfLife && nations && religionPlacement
			? TIMING.measure({
					stage: "holy sites",
					timings: infrastructureTiming,
					fn: () => {
						const { governmentType, pendingTheocracy } = nations
						const deferred =
							governmentType && pendingTheocracy
								? {
										nations: { ...nations, governmentType, pendingTheocracy },
										techLevel: population.techLevel,
										waterAccess:
											post.waterAccess ?? new Uint8Array(provinces.count),
										leadingTechLevel: params.targetTechLevel,
									}
								: undefined
						const placed = HOLY_SITES.place({
							placement: religionPlacement,
							provinces,
							population,
							urbanPopulation: urbanization.urbanPopulation,
							wayOfLife,
							nations,
							elevationKm: elevation_km,
							r_xyz: mesh.r_xyz,
							planetRadiusKm: params.planetRadiusKm,
							theocracyCapitals: deferred
								? GOVERNMENT.theocracyCapitals(deferred)
								: new Set(),
							seed: params.seed,
						})
						const theocracyPlacement = deferred
							? GOVERNMENT.placeTheocracies({
									...deferred,
									seatProvinces: HOLY_SITES.seatOrder({
										holySites: placed,
										placement: religionPlacement,
									}),
								})
							: undefined
						return {
							holySites: deferred
								? {
										...placed,
										landed: HOLY_SITES.landed({
											holySites: placed,
											nations: deferred.nations,
										}),
									}
								: placed,
							theocracyPlacement,
						}
					},
				})
			: null
	const religionTenets =
		provinces && population && wayOfLife && religionPlacement && holySiteStage
			? TIMING.measure({
					stage: "tenets",
					timings: infrastructureTiming,
					fn: () =>
						RELIGION_TENETS.assign({
							religions: religionPlacement.religions,
							religionTypes: religionPlacement.religionTypes,
							religionFamilies: religionPlacement.religionFamilies,
							doctrine: RELIGION_DOCTRINE.of({
								religionTypes: religionPlacement.religionTypes,
								religionFamilies: religionPlacement.religionFamilies,
								forager: holySiteStage.holySites.forager,
								seed: params.seed,
							}),
							holySites: holySiteStage.holySites,
							provinces,
							population,
							wayOfLife,
							seed: params.seed,
						}),
				})
			: undefined
	const cultureTraditions =
		provinces &&
		population &&
		wayOfLife &&
		religionPlacement &&
		holySiteStage &&
		provinceSociety.cultures
			? TIMING.measure({
					stage: "traditions",
					timings: infrastructureTiming,
					fn: () =>
						CULTURE_TRADITIONS.assign({
							cultures: provinceSociety.cultures!,
							religions: religionPlacement.religions,
							doctrine: RELIGION_DOCTRINE.of({
								religionTypes: religionPlacement.religionTypes,
								religionFamilies: religionPlacement.religionFamilies,
								forager: holySiteStage.holySites.forager,
								seed: params.seed,
							}),
							provinces,
							population,
							wayOfLife,
							topography: post.topography ?? null,
							vegetation: post.vegetation ?? null,
							koppenClimate: post.koppenClimate ?? null,
							seed: params.seed,
						}),
				})
			: undefined
	const religionGender = religionPlacement
		? RELIGION_GENDER.assign({
				religionTypes: religionPlacement.religionTypes,
				religionFamilies: religionPlacement.religionFamilies,
				seed: params.seed,
			})
		: undefined
	SIM_DERIVE.restrictGenderSystems({
		cultures: provinceSociety.cultures,
		religions: religionPlacement?.religions,
		religionGender,
		seed: params.seed,
	})
	if (colonial) COLONIAL_CULTURE.inheritGender(colonial)
	const { locations, tradeGoods } = post
	const goods =
		provinces && nations && population && locations && tradeGoods && markets
			? TIMING.measure({
					stage: "location goods",
					timings: infrastructureTiming,
					fn: () =>
						LOCATION_GOODS.assign({
							provinces,
							locations,
							material: tradeGoods.material,
							deposits: post.deposits ?? null,
							numRegions: mesh.numRegions,
							techLevel: population.techLevel,
							leaderLevel,
							waterAccess: post.waterAccess ?? new Uint8Array(provinces.count),
							sovereign: nations.sovereign,
							urbanPopulation: urbanization.urbanPopulation,
							markets,
							settlementRegions: provinceSociety.settlementRegions,
							population: population.population,
							r_xyz: mesh.r_xyz,
							wayOfLife,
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
	const quakeHistory = EARTHQUAKES.history({
		segments: EARTHQUAKES.segments({
			mesh,
			boundary,
			seeds: quakeSeeds.seeds,
			base: quakeSeeds.base,
			planetRadiusKm: params.planetRadiusKm,
		}),
		planetRadiusKm: params.planetRadiusKm,
		rateShare: path.quakeShare,
		seed: params.seed,
	})

	return {
		mesh,
		isEarthImport: false,
		plates: path.plates,
		plateAssignment: path.plateAssignment,
		boundary,
		distFields,
		elevation,
		terrainFeatures,
		arcRun: path.arcRun,
		presentTectonics,
		elevation_km,
		params,
		climate: post.climate,
		wind: post.wind,
		windMonthly: post.windMonthly,
		oceanDist: post.distances.ocean,
		rainfall: post.rainfall,
		hazards: post.hazards,
		cycloneRisk: post.cycloneRisk,
		circulationBelts: post.circulationBelts,
		cloudCoverMonthly: post.cloudCoverMonthly,
		tornadoRisk: post.tornadoRisk,
		tidalRange: post.tidalRange,
		tidalSchedule: post.tidalSchedule,
		volcanism: {
			volcanoes: Int32Array.from(
				vents
					.filter(
						(vent) => vent.active && !vent.supervolcano && isLand[vent.region],
					)
					.map((vent) => vent.region),
			),
			hotspot: r_hotspot,
			hotspotExposure,
			eruptions: PRESENT_TECTONICS.eruptionHistory({
				present: presentTectonics,
				elevationKm: elevation_km,
				planetRadiusKm: params.planetRadiusKm,
				seed: params.seed,
			}),
		},
		seismicity: {
			quakes: quakeHistory,
		},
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
		landformSites: landforms?.sites,
		landformStats: landforms?.stats,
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
		languages,
		languageShift: languageShift?.diagnostics,
		colonialCultures: colonial?.diagnostics,
		religions: religionPlacement?.religions,
		religionFamilies: religionPlacement?.religionFamilies,
		religionTypes: religionPlacement?.religionTypes,
		religionGender,
		religionPlacement: religionPlacement?.diagnostics,
		holySites: holySiteStage?.holySites,
		religionTenets,
		cultureTraditions,
		theocracyPlacement: holySiteStage?.theocracyPlacement,
		landmarks: provinceSociety.landmarks,
		population: post.population,
		farming: post.farming,
		locationGoods: goods?.good,
		goodShares: goods?.shares,
		settlementRegions: provinceSociety.settlementRegions,
		settlementWaterLandmarks: provinceSociety.settlementWaterLandmarks,
		settlementPortRegions: provinceSociety.settlementPortRegions,
		routes,
		markets: goods ? markets : null,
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
		fn: preparation.prepareTectonics,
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
