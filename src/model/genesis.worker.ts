/// <reference lib="webworker" />

import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { JOURNAL } from "@/model/history/sim/engine/journal"
import { PLAY } from "@/model/history/sim/engine/play"
import type { PlayAction } from "@/model/history/sim/engine/play/types"
import { SIM_ENGINE } from "@/model/history/sim/engine/simulation"
import { STATE } from "@/model/history/sim/engine/state"
import { HEIR_PLAN } from "@/model/history/sim/engine/state/rulers/heirs"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { IMPORT_HEIGHTMAP } from "@/model/pipelines/import-heightmap"
import { PARALLEL } from "@/model/shared/parallel"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"
import { PATHFIND } from "@/model/society/infrastructure/pathfinding"
import type { RouteStart } from "@/model/society/infrastructure/trade/routing/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type {
	GenesisWorkerRequest,
	GenesisWorkerResponse,
	PostPlayViewParams,
	RunSimulationParams,
	SerializedGenesisWorld,
} from "@/model/worker-protocol/types"
import { GEOMETRY_DATA } from "@/ui/genesis/renderer/geometry-preparation/data"

declare const self: DedicatedWorkerGlobalScope

PARALLEL.configureBrowser(
	() =>
		new Worker(
			new URL("./shared/parallel/worker/browser.worker.ts", import.meta.url),
			{ type: "module" },
		),
)

// Live-play sim state: the sim only advances as far as "simulate" has ticked
// it. historyState is (re)seeded at generate/import time via initHistory.
let historyState: HistoryState | null = null
let historyRng: ReturnType<typeof HISTORY_RNG.createHistoryRng> | null = null
let historyTime = 0
let simulationRunning = false
let historySession = 0
let simulationRun = 0

function getProgressLabel(label: string): string {
	switch (label) {
		case "Building sphere mesh...":
			return "Mesh setup"
		case "mesh":
			return "Mesh"
		case "coarse-plates":
			return "Coarse plates"
		case "project":
			return "Project plates"
		case "smooth-plates":
			return "Smooth plates"
		case "super-plates":
			return "Super plates"
		case "collision":
			return "Plate collision"
		case "distance-fields":
			return "Distance fields"
		case "peak-compression":
			return "Peak compression"
		case "highlands":
			return "Highlands"
		case "uplands":
			return "Volcanic highlands"
		case "bulges":
			return "Volcanic bulges"
		case "cracks":
			return "Rifts and valleys"
		case "rift-belt":
			return "Rift belt"
		case "impact-plan":
			return "Impacts"
		case "post-pipeline":
		case "import:post-pipeline":
			return "World features"
		case "urbanization":
			return "Cities"
		case "Post: climate":
			return "Temperature"
		case "Post: circulation":
			return "Circulation"
		case "Post: dtr + pet":
			return "DTR + PET"
		case "Post: observed Earth climate":
			return "Earth climate"
		case "Post: pasta climate":
			return "Climate bands"
		case "Post: climate zones":
			return "Climate zones"
		case "Post: koppen climate":
			return "Köppen climate"
		case "Post: trade goods":
			return "Trade goods"
		case "import:mesh":
			return "Import mesh"
		case "import:heightmap":
			return "Heightmap"
		case "import:post":
			return "Terrain"
		case "import:plates":
			return "Plates"
		case "import:society":
			return "Society"
		case "Initializing history":
			return "History"
	}
	const shortLabel = label.startsWith("Post: ") ? label.slice(6) : label
	return `${shortLabel[0].toUpperCase()}${shortLabel.slice(1)}`
}

// The province the player last clicked.
let playProvince = -1

function postJournal(state: HistoryState): void {
	const journal = state.journal
	self.postMessage(
		{
			type: "sim-progress",
			timeMs: historyTime,
			journal,
		} satisfies GenesisWorkerResponse,
		JOURNAL.transferList(journal),
	)
	JOURNAL.releaseSent(state)
}

function postPlayView(params: PostPlayViewParams): void {
	self.postMessage({
		type: "play-view",
		timeMs: historyTime,
		view: PLAY.view({ ...params, province: playProvince }),
	} satisfies GenesisWorkerResponse)
}

function runPlayAction(action: PlayAction | null): void {
	const state = historyState
	if (!state || !historyRng) return
	let message = ""
	if (action) {
		const noteCursor = state.events.length
		message = PLAY.act({ state, action, rng: historyRng })
		HEIR_PLAN.reconcile(state)
		JOURNAL.flush({ state, noteCursor, census: false, initial: false })
		postJournal(state)
	}
	postPlayView({ state, alerts: [], message })
}

async function runSimulation({
	tickMs,
	delayMs,
}: RunSimulationParams): Promise<void> {
	if (!historyState || !historyRng || simulationRunning) return
	const session = historySession,
		run = ++simulationRun
	simulationRunning = true

	while (
		simulationRunning &&
		session === historySession &&
		run === simulationRun
	) {
		try {
			historyTime += tickMs
			SIM_ENGINE.simulateUntil({
				state: historyState,
				targetTimeMs: historyTime,
				rng: historyRng,
				validate: false,
			})
			postJournal(historyState)
			if (historyState.player) {
				const alerts = PLAY.follow({
					state: historyState,
					rng: historyRng,
				})
				postPlayView({ state: historyState, alerts, message: "" })
				// Anything that happens to the player stops the clock.
				if (alerts.length > 0) {
					simulationRunning = false
					self.postMessage({
						type: "history-stopped",
						session,
						timeMs: historyTime,
						complete: false,
					} satisfies GenesisWorkerResponse)
					return
				}
			}
		} catch (error) {
			const err = error instanceof Error ? error : new Error(String(error))
			self.postMessage({
				type: "error",
				message: `Simulation error at ${historyTime}: ${err.message}`,
				stack: err.stack,
			} satisfies GenesisWorkerResponse)
			simulationRunning = false
			return
		}
		await new Promise((resolve) => setTimeout(resolve, delayMs))
	}
}

interface PathfindSeedWorld {
	params: { planetRadiusKm?: number; targetTechLevel: number }
	mesh: { r_xyz: Float32Array; adjOffset: Int32Array; adjList: Int32Array }
	isLand: Uint8Array | null
	vegetation: Uint8Array | null
	topography: Uint8Array | null
	regionProvince: Int32Array | null
	desolate: Uint8Array | null
}

// Retained so pathfinding can use the mesh after the world buffers transfer.
let lastGeneratedWorld: PathfindSeedWorld | null = null

function clonePathfindSeedWorld(
	world: ReturnType<typeof GENERATE_WORLD.generateGenesisWorld>,
): PathfindSeedWorld {
	return {
		params: {
			planetRadiusKm: world.params.planetRadiusKm,
			targetTechLevel: world.params.targetTechLevel,
		},
		mesh: {
			r_xyz: world.mesh.r_xyz.slice(),
			adjOffset: world.mesh.adjOffset.slice(),
			adjList: world.mesh.adjList.slice(),
		},
		isLand: world.isLand ? world.isLand.slice() : null,
		vegetation: world.vegetation ? world.vegetation.slice() : null,
		topography: world.topography ? world.topography.slice() : null,
		regionProvince: world.provinces?.regionProvince.slice() ?? null,
		desolate: world.provinces?.desolate.slice() ?? null,
	}
}
function serializeWorld(
	world: ReturnType<typeof GENERATE_WORLD.generateGenesisWorld>,
): SerializedGenesisWorld {
	return {
		mesh: world.mesh,
		plateAssignment: world.plateAssignment,
		elevation: world.elevation,
		terrainFeatures: world.terrainFeatures,
		elevation_km: world.elevation_km,
		params: world.params,
		isEarthImport: world.isEarthImport,
		timings: world.timings,
		continentCount: world.continentCount,
		climate: world.climate,
		wind: world.wind,
		windMonthly: world.windMonthly,
		oceanDist: world.oceanDist,
		distCoast: world.distFields?.distCoast,
		rainfall: world.rainfall,
		hazards: world.hazards,
		cycloneRisk: world.cycloneRisk,
		circulationBelts: world.circulationBelts,
		cloudCoverMonthly: world.cloudCoverMonthly,
		tornadoRisk: world.tornadoRisk,
		tidalRange: world.tidalRange,
		tidalSchedule: world.tidalSchedule,
		volcanism: world.volcanism,
		seismicity: world.seismicity,
		climateZones: world.climateZones,
		realClimateZones: world.realClimateZones,
		pastaClimate: world.pastaClimate,
		pastaDebug: world.pastaDebug,
		iceThickness: world.iceThickness,
		iceMinMonthly: world.iceMinMonthly,
		iceMaxMonthly: world.iceMaxMonthly,
		koppenClimate: world.koppenClimate,
		realKoppenClimate: world.realKoppenClimate,
		realPastaClimate: world.realPastaClimate,
		realPastaDebug: world.realPastaDebug,
		vegetation: world.vegetation,
		realVegetation: world.realVegetation,
		topography: world.topography,
		eu5Topography: world.eu5Topography,
		eu5Vegetation: world.eu5Vegetation,
		eu5Climate: world.eu5Climate,
		coastal: world.coastal,
		waterAccess: world.waterAccess,
		riverAccess: world.riverAccess,
		lakeAccess: world.lakeAccess,
		slopeScore: world.slopeScore,
		rock: world.rock,
		youngKind: world.youngKind,
		glaciated: world.glaciated,
		soilFertility: world.soilFertility,
		soilModifier: world.soilModifier,
		groundwater: world.groundwater,
		groundwaterStats: world.groundwaterStats,
		shore: world.shore,
		shoreStats: world.shoreStats,
		seabed: world.seabed,
		seabedStats: world.seabedStats,
		karst: world.karst,
		caveSites: world.caveSites,
		karstStats: world.karstStats,
		landformSites: world.landformSites,
		landformStats: world.landformStats,
		deposits: world.deposits,
		isLand: world.isLand,
		riverLand: world.riverLand,
		rivers: world.rivers
			? {
					flow: world.rivers.flow,
					flow_monthly: world.rivers.flow_monthly,
					riverId: world.rivers.riverId,
					riverLengthKm: world.rivers.riverLengthKm,
					riverNames: world.rivers.riverNames,
					visible: world.rivers.visible,
					drawn: world.rivers.drawn,
					drainTarget: world.rivers.drainTarget,
					basinId: world.rivers.basinId,
					waterLevel: world.rivers.waterLevel,
					lakeKind: world.rivers.lakeKind,
					regime: world.rivers.regime,
					floodFrom: world.rivers.floodFrom,
					floodTo: world.rivers.floodTo,
					farFed: world.rivers.farFed,
					lakeSeason: world.rivers.lakeSeason,
					lakeHigh: world.rivers.lakeHigh,
					lakeLow: world.rivers.lakeLow,
					lakeSwingM: world.rivers.lakeSwingM,
					lines: world.rivers.lines,
					maxFlow: world.rivers.maxFlow,
					minFlow: world.rivers.minFlow,
				}
			: world.rivers,
		oceanCurrents: world.oceanCurrents,
		provinces: world.provinces,
		locations: world.locations,
		nations: world.nations,
		cultures: world.cultures,
		heritages: world.heritages,
		languages: world.languages,
		religions: world.religions,
		religionFamilies: world.religionFamilies,
		religionTypes: world.religionTypes,
		religionGender: world.religionGender,
		holySites: world.holySites,
		religionTenets: world.religionTenets,
		cultureTraditions: world.cultureTraditions,
		landmarks: world.landmarks
			? {
					regionLandmark: world.landmarks.regionLandmark,
					type: world.landmarks.type,
					size: world.landmarks.size,
					dominantCulture: world.landmarks.dominantCulture,
					nameSeeds: world.landmarks.nameSeeds,
					realNames: world.landmarks.realNames,
					count: world.landmarks.count,
				}
			: undefined,
		routes: world.routes ? TRANSPORT.packRoutes(world.routes.routes) : null,
		network: world.routes ? TRANSPORT.packNetwork(world.routes.network) : null,
		development: world.development,
		urbanPopulation: world.urbanPopulation,
		population: world.population,
		farming: world.farming,
		dtr_annual: world.dtr_annual,
		dtr_monthly: world.dtr_monthly,
		observedCloudCover: world.observedCloudCover,
		observedHydrology: world.observedHydrology,
		hydrology: world.hydrology
			? { aet_monthly: world.hydrology.aet_monthly }
			: undefined,
		observedDtr: world.observedDtr,
		observedHumidity: world.observedHumidity,
		observedWind: world.observedWind,
		observedCurrent: world.observedCurrent,
		locationGoods: world.locationGoods,
		goodShares: world.goodShares,
		...(world.markets ? { markets: world.markets } : {}),
		settlementRegions: world.settlementRegions,
		settlementWaterLandmarks: world.settlementWaterLandmarks,
		settlementPortRegions: world.settlementPortRegions,
	}
}

function partitionBuffers(p: {
	assignment: Int32Array
	seeds: Int32Array
	languageSeeds?: Int32Array
	nameSeeds?: Int32Array
	genderSystems?: Uint8Array
	adjOffset: Int32Array
	adjList: Int32Array
	size: Int32Array
	colors: Float32Array
	blendSecondary?: Int32Array
	blendWeight?: Float32Array
}): Transferable[] {
	const languageSeeds = p.languageSeeds ?? new Int32Array(0)
	const nameSeeds = p.nameSeeds ?? new Int32Array(0)
	const genderSystems = p.genderSystems ?? new Uint8Array(0)
	const buffers = [
		p.assignment.buffer as ArrayBuffer,
		p.seeds.buffer as ArrayBuffer,
		languageSeeds.buffer as ArrayBuffer,
		nameSeeds.buffer as ArrayBuffer,
		genderSystems.buffer as ArrayBuffer,
		p.adjOffset.buffer as ArrayBuffer,
		p.adjList.buffer as ArrayBuffer,
		p.size.buffer as ArrayBuffer,
		p.colors.buffer as ArrayBuffer,
	]
	if (p.blendSecondary) buffers.push(p.blendSecondary.buffer as ArrayBuffer)
	if (p.blendWeight) buffers.push(p.blendWeight.buffer as ArrayBuffer)
	return buffers
}

function layerBuffers<
	T extends { [K in keyof T]: { buffer: ArrayBufferLike } },
>(layers: T): ArrayBufferLike[] {
	return Object.values<{ buffer: ArrayBufferLike }>(layers).map(
		(layer) => layer.buffer,
	)
}

function nationBuffers(n: {
	assignment: Int32Array
	seeds: Int32Array
	languageSeeds?: Int32Array
	nameSeeds?: Int32Array
	adjOffset: Int32Array
	adjList: Int32Array
	size: Int32Array
	colors: Float32Array
	parent: Int32Array
	depth: Int32Array
	childOffset: Int32Array
	childList: Int32Array
	sovereign: Int32Array
	gravity: Float32Array
	titles: {
		tier: Uint8Array
		seat: Int32Array
		holder: Int32Array
		regionOf: Int32Array
	}
	governmentType?: Uint8Array
}): Transferable[] {
	const nameSeeds = n.nameSeeds ?? new Int32Array(0)
	return [
		...partitionBuffers(n),
		nameSeeds.buffer as ArrayBuffer,
		n.parent.buffer as ArrayBuffer,
		n.depth.buffer as ArrayBuffer,
		n.childOffset.buffer as ArrayBuffer,
		n.childList.buffer as ArrayBuffer,
		n.sovereign.buffer as ArrayBuffer,
		n.gravity.buffer as ArrayBuffer,
		n.titles.tier.buffer as ArrayBuffer,
		n.titles.seat.buffer as ArrayBuffer,
		n.titles.holder.buffer as ArrayBuffer,
		n.titles.regionOf.buffer as ArrayBuffer,
		...(n.governmentType ? [n.governmentType.buffer as ArrayBuffer] : []),
	]
}

function locationBuffers(l: {
	regionLocation: Int32Array
	locationProvince: Int32Array
	seeds: Int32Array
	adjOffset: Int32Array
	adjList: Int32Array
	size: Int32Array
	colors: Float32Array
}): Transferable[] {
	return [
		l.regionLocation.buffer as ArrayBuffer,
		l.locationProvince.buffer as ArrayBuffer,
		l.seeds.buffer as ArrayBuffer,
		l.adjOffset.buffer as ArrayBuffer,
		l.adjList.buffer as ArrayBuffer,
		l.size.buffer as ArrayBuffer,
		l.colors.buffer as ArrayBuffer,
	]
}

function provinceBuffers(p: {
	regionProvince: Int32Array
	seeds: Int32Array
	desolate: Uint8Array
	landmassId: Int32Array
	adjOffset: Int32Array
	adjList: Int32Array
	size: Int32Array
	colors: Float32Array
}): Transferable[] {
	return [
		p.regionProvince.buffer as ArrayBuffer,
		p.seeds.buffer as ArrayBuffer,
		p.desolate.buffer as ArrayBuffer,
		p.landmassId.buffer as ArrayBuffer,
		p.adjOffset.buffer as ArrayBuffer,
		p.adjList.buffer as ArrayBuffer,
		p.size.buffer as ArrayBuffer,
		p.colors.buffer as ArrayBuffer,
	]
}

function buildTransferList(world: SerializedGenesisWorld): Transferable[] {
	const transfer = new Set<Transferable>([
		world.mesh.r_xyz.buffer,
		world.mesh.t_xyz.buffer,
		world.mesh.triangles.buffer,
		world.mesh.halfedges.buffer,
		world.mesh.adjOffset.buffer,
		world.mesh.adjList.buffer,
		world.mesh.neighborDist.buffer,
		world.mesh.regionArea.buffer,
		world.mesh.s_begin_r.buffer,
		world.mesh.s_end_r.buffer,
		world.mesh.s_inner_t.buffer,
		world.mesh.s_outer_t.buffer,
		world.plateAssignment.buffer,
		world.elevation.buffer,
		world.elevation_km.buffer,
	])
	const add = (...items: Transferable[]) => {
		for (const item of items) transfer.add(item)
	}
	if (world.routes) {
		add(...Object.values(world.routes).map((array) => array.buffer))
	}
	if (world.network) {
		add(...Object.values(world.network).map((array) => array.buffer))
	}
	if (world.terrainFeatures) {
		add(
			world.terrainFeatures.featureMask.buffer,
			world.terrainFeatures.dominantFeature.buffer,
		)
	}
	if (world.climate) {
		add(
			world.climate.sea_ice_months.buffer,
			world.climate.temperature_avg.buffer,
			world.climate.temperature_min.buffer,
			world.climate.temperature_max.buffer,
			world.climate.temperature_monthly.buffer,
			world.climate.temperature_monthly_range.buffer,
			world.climate.insolation_monthly.buffer,
			world.climate.declination_monthly.buffer,
			world.climate.pet_monthly.buffer,
			world.climate.daylight_hours_monthly.buffer,
		)
		if (world.climate.real_temperature_avg) {
			add(world.climate.real_temperature_avg.buffer)
		}
		if (world.climate.real_temperature_monthly) {
			add(world.climate.real_temperature_monthly.buffer)
		}
		if (world.climate.temperature_diff_avg) {
			add(world.climate.temperature_diff_avg.buffer)
		}
		if (world.climate.temperature_diff_monthly) {
			add(world.climate.temperature_diff_monthly.buffer)
		}
	}
	add(
		world.wind.windU.buffer,
		world.wind.windV.buffer,
		world.wind.pressure.buffer,
		world.wind.windSpeed.buffer,
	)
	add(world.windMonthly.u.buffer, world.windMonthly.v.buffer)
	if (world.oceanDist) add(world.oceanDist.buffer)
	if (world.distCoast) add(world.distCoast.buffer)
	if (world.rainfall) {
		add(world.rainfall.monthly.buffer, world.rainfall.annual.buffer)
		if (world.rainfall.real_monthly) add(world.rainfall.real_monthly.buffer)
		if (world.rainfall.real_annual) add(world.rainfall.real_annual.buffer)
		if (world.rainfall.diff_monthly) add(world.rainfall.diff_monthly.buffer)
		if (world.rainfall.diff_annual) add(world.rainfall.diff_annual.buffer)
	}
	if (world.oceanCurrents) {
		add(
			world.oceanCurrents.sst.buffer,
			world.oceanCurrents.sstMonthly.buffer,
			world.oceanCurrents.flowU.buffer,
			world.oceanCurrents.flowV.buffer,
			world.oceanCurrents.flowUMonthly.buffer,
			world.oceanCurrents.flowVMonthly.buffer,
		)
	}
	if (world.cycloneRisk) add(world.cycloneRisk.buffer)
	if (world.tornadoRisk) add(world.tornadoRisk.buffer)
	if (world.tidalRange) add(world.tidalRange.buffer)
	if (world.hazards) {
		add(
			world.hazards.earthquake.buffer,
			world.hazards.volcano.buffer,
			world.hazards.danger.buffer,
		)
	}
	if (world.volcanism)
		add(world.volcanism.hotspot.buffer, world.volcanism.volcanoes.buffer)
	if (world.climateZones) add(world.climateZones.buffer)
	if (world.pastaClimate) add(world.pastaClimate.buffer)
	if (world.pastaDebug) {
		for (const arr of Object.values(world.pastaDebug)) {
			add((arr as Float32Array).buffer)
		}
	}
	if (world.koppenClimate) add(world.koppenClimate.buffer)
	if (world.realKoppenClimate) add(world.realKoppenClimate.buffer)
	if (world.realPastaClimate) add(world.realPastaClimate.buffer)
	if (world.realPastaDebug) {
		for (const arr of Object.values(world.realPastaDebug)) {
			add((arr as Float32Array).buffer)
		}
	}
	if (world.iceThickness) add(world.iceThickness.buffer)
	if (world.iceMinMonthly) add(world.iceMinMonthly.buffer)
	if (world.iceMaxMonthly) add(world.iceMaxMonthly.buffer)
	if (world.vegetation) add(world.vegetation.buffer)
	if (world.topography) add(world.topography.buffer)
	if (world.coastal) add(world.coastal.buffer)
	if (world.waterAccess) add(world.waterAccess.buffer)
	if (world.riverAccess) add(world.riverAccess.buffer)
	if (world.lakeAccess) add(world.lakeAccess.buffer)
	if (world.slopeScore) add(world.slopeScore.buffer)
	if (world.rock) add(world.rock.buffer)
	if (world.youngKind) add(world.youngKind.buffer)
	if (world.glaciated) add(world.glaciated.buffer)
	if (world.soilFertility) add(world.soilFertility.buffer)
	if (world.soilModifier) add(world.soilModifier.buffer)
	if (world.groundwater) add(...layerBuffers(world.groundwater))
	if (world.shore) add(...layerBuffers(world.shore))
	if (world.seabed) add(...layerBuffers(world.seabed))
	if (world.karst) add(...layerBuffers(world.karst))
	if (world.caveSites) add(...layerBuffers(world.caveSites))
	if (world.landformSites) add(...layerBuffers(world.landformSites))
	if (world.deposits) add(world.deposits.rows.buffer)
	if (world.dtr_annual) add(world.dtr_annual.buffer)
	if (world.dtr_monthly) add(world.dtr_monthly.buffer)
	if (world.observedCloudCover?.real_monthly)
		add(world.observedCloudCover.real_monthly.buffer)
	if (world.observedCloudCover?.real_annual)
		add(world.observedCloudCover.real_annual.buffer)
	if (world.observedHydrology?.aet_monthly)
		add(world.observedHydrology.aet_monthly.buffer)
	if (world.observedHydrology?.pet_monthly)
		add(world.observedHydrology.pet_monthly.buffer)
	if (world.observedDtr?.real_monthly)
		add(world.observedDtr.real_monthly.buffer)
	if (world.observedDtr?.real_annual) add(world.observedDtr.real_annual.buffer)
	if (world.observedDtr?.diff_monthly)
		add(world.observedDtr.diff_monthly.buffer)
	if (world.observedDtr?.diff_annual) add(world.observedDtr.diff_annual.buffer)
	if (world.observedHumidity?.real_monthly)
		add(world.observedHumidity.real_monthly.buffer)
	if (world.observedHumidity?.real_annual)
		add(world.observedHumidity.real_annual.buffer)
	if (world.observedWind?.real_u_monthly)
		add(world.observedWind.real_u_monthly.buffer)
	if (world.observedWind?.real_v_monthly)
		add(world.observedWind.real_v_monthly.buffer)
	if (world.observedWind?.real_speed_monthly)
		add(world.observedWind.real_speed_monthly.buffer)
	if (world.observedCurrent?.real_u_monthly)
		add(world.observedCurrent.real_u_monthly.buffer)
	if (world.observedCurrent?.real_v_monthly)
		add(world.observedCurrent.real_v_monthly.buffer)
	if (world.observedCurrent?.real_speed_monthly)
		add(world.observedCurrent.real_speed_monthly.buffer)
	if (world.observedCurrent?.real_sst_anomaly_monthly)
		add(world.observedCurrent.real_sst_anomaly_monthly.buffer)
	if (world.hydrology) add(world.hydrology.aet_monthly.buffer)
	if (world.isLand) add(world.isLand.buffer)
	if (world.riverLand) add(world.riverLand.buffer)
	if (world.settlementRegions) add(world.settlementRegions.buffer)
	if (world.settlementWaterLandmarks) add(world.settlementWaterLandmarks.buffer)
	if (world.settlementPortRegions) add(world.settlementPortRegions.buffer)
	if (world.provinces) add(...provinceBuffers(world.provinces))
	if (world.locations) add(...locationBuffers(world.locations))
	if (world.rivers) {
		add(
			world.rivers.flow.buffer,
			world.rivers.flow_monthly.buffer,
			world.rivers.riverId.buffer,
			world.rivers.riverLengthKm.buffer,
			world.rivers.visible.buffer,
			world.rivers.drawn.buffer,
			world.rivers.drainTarget.buffer,
			world.rivers.basinId.buffer,
			world.rivers.waterLevel.buffer,
			world.rivers.lakeKind.buffer,
			world.rivers.regime.buffer,
			world.rivers.floodFrom.buffer,
			world.rivers.floodTo.buffer,
			world.rivers.farFed.buffer,
			world.rivers.lakeSeason.buffer,
			world.rivers.lakeHigh.buffer,
			world.rivers.lakeLow.buffer,
			world.rivers.lakeSwingM.buffer,
		)
	}
	if (world.nations) add(...nationBuffers(world.nations))
	if (world.leaderDynasty) add(world.leaderDynasty.buffer)
	if (world.leaderNameSeed) add(world.leaderNameSeed.buffer)
	if (world.leaderClaim) add(world.leaderClaim.buffer)
	if (world.leaderBirthYear) add(world.leaderBirthYear.buffer)
	if (world.cultures) add(...partitionBuffers(world.cultures))
	if (world.heritages) add(...partitionBuffers(world.heritages))
	if (world.languages) add(...partitionBuffers(world.languages))
	if (world.religions) add(...partitionBuffers(world.religions))
	if (world.religionFamilies) add(world.religionFamilies.buffer)
	if (world.religionTypes) add(world.religionTypes.buffer)
	if (world.religionGender) add(world.religionGender.buffer)
	if (world.holySites)
		add(
			world.holySites.sites.buffer,
			world.holySites.eminent.buffer,
			world.holySites.wild.buffer,
			world.holySites.religiousSeat.buffer,
			world.holySites.headRealm.buffer,
			world.holySites.headKind.buffer,
			world.holySites.landed.buffer,
			world.holySites.forager.buffer,
		)
	if (world.religionTenets)
		add(
			world.religionTenets.tenets.buffer,
			world.religionTenets.syncretism.buffer,
		)
	if (world.cultureTraditions)
		add(
			world.cultureTraditions.ethos.buffer,
			world.cultureTraditions.traditions.buffer,
		)
	if (world.landmarks) {
		add(
			world.landmarks.regionLandmark.buffer,
			world.landmarks.type.buffer,
			world.landmarks.size.buffer,
		)
		if (world.landmarks.dominantCulture) {
			add(world.landmarks.dominantCulture.buffer)
		}
		if (world.landmarks.nameSeeds) {
			add(world.landmarks.nameSeeds.buffer)
		}
	}
	if (world.development) add(world.development.buffer)
	if (world.urbanPopulation) add(world.urbanPopulation.buffer)
	if (world.farming)
		add(
			world.farming.farmingYear.buffer,
			world.farming.adoptionYear.buffer,
			world.farming.herdYear.buffer,
			world.farming.herdAdoptionYear.buffer,
			world.farming.hearthOf.buffer,
			world.farming.farmingFrom.buffer,
			world.farming.settledYear.buffer,
			world.farming.postMode.buffer,
			world.farming.forageDensity.buffer,
			world.farming.farmCapacity.buffer,
			world.farming.herdCapacity.buffer,
			world.farming.farmFit.buffer,
			world.farming.terraceFit.buffer,
			world.farming.ground.plough.buffer,
			world.farming.ground.terrace.buffer,
			world.farming.herdFit.buffer,
			world.farming.herdColonial.buffer,
			world.farming.farmModern.buffer,
		)
	if (world.population) {
		add(
			world.population.habitability.buffer,
			world.population.population.buffer,
			world.population.techLevel.buffer,
		)
		if (world.population.migrationWave)
			add(world.population.migrationWave.buffer)
		if (world.population.arrivalYear) add(world.population.arrivalYear.buffer)
		if (world.population.predecessor) add(world.population.predecessor.buffer)
		if (world.population.settlementOrder)
			add(world.population.settlementOrder.buffer)
		if (world.population.contactYear) add(world.population.contactYear.buffer)
	}
	if (world.locationGoods) add(world.locationGoods.buffer)
	if (world.goodShares) add(world.goodShares.buffer)

	return Array.from(transfer)
}

self.onmessage = async (event: MessageEvent<GenesisWorkerRequest>) => {
	const message = event.data

	if (message.type === "play") {
		playProvince = message.province
		runPlayAction(message.action)
		return
	}
	if (message.type === "pause") {
		simulationRun++
		simulationRunning = false
		return
	}

	if (message.type === "simulate") {
		if (!historyState || !historyRng) {
			self.postMessage({
				type: "error",
				message: "No world generated yet - generate a world first",
			} satisfies GenesisWorkerResponse)
			return
		}
		void runSimulation({
			tickMs: message.tickMs ?? STATE.yearMs,
			delayMs: message.delayMs ?? 0,
		})
		return
	}

	if (message.type === "pathfind") {
		if (!lastGeneratedWorld) {
			self.postMessage({
				type: "error",
				message: "No world generated yet",
			} satisfies GenesisWorkerResponse)
			return
		}

		const world = lastGeneratedWorld
		const numRegions = world.mesh.r_xyz.length / 3

		// Build route edge set from network
		const routeEdges = new Set<number>()
		if (message.network) {
			const span = numRegions
			for (let i = 0; i < message.network.kind.length; i++) {
				const from = message.network.fromRegion[i]
				const to = message.network.toRegion[i]
				const key = Math.min(from, to) * span + Math.max(from, to)
				routeEdges.add(key)
			}
		}

		const result = PATHFIND.pathfind({
			graph: {
				numRegions,
				adjOffset: world.mesh.adjOffset,
				adjList: world.mesh.adjList,
				r_xyz: world.mesh.r_xyz,
				regionIsLand: world.isLand ?? null,
				vegetation: world.vegetation ?? null,
				topography: world.topography ?? null,
				waterDepth: null,
				routeEdges,
				planetRadiusKm: world.params.planetRadiusKm ?? 6371,
				regionProvince: world.regionProvince,
				desolate: world.desolate,
			},
			request: {
				startRegion: message.startRegion,
				endRegion: message.endRegion,
				allowLand: message.allowLand,
				allowSea: message.allowSea,
			},
		})

		self.postMessage({
			type: "pathfind-result",
			pathRegions: Int32Array.from(result.pathRegions),
			distanceKm: result.distanceKm,
			landKm: result.landKm,
			seaKm: result.seaKm,
			travelDays: result.travelDays,
			reachable: result.reachable,
		} satisfies GenesisWorkerResponse)
		return
	}

	historySession++
	const generationSession = historySession
	simulationRunning = false
	const progressCb = (label: string, pct?: number) => {
		if (generationSession !== historySession) return
		const progressLabel = getProgressLabel(label)
		self.postMessage({
			type: "progress",
			label: progressLabel,
			stage: label,
			pct,
		} satisfies GenesisWorkerResponse)
	}

	try {
		let generated: ReturnType<typeof GENERATE_WORLD.generateGenesisWorld>
		let routeStart: RouteStart | null = null
		if (message.type === "generate") {
			generated = await GENERATE_WORLD.generateGenesisWorldAsync({
				params: message.params,
				onProgress: progressCb,
				onTerrainReady: (terrain) => {
					if (generationSession !== historySession) return
					self.postMessage({
						type: "terrain-ready",
						terrain: GEOMETRY_DATA.snapshot(terrain),
					} satisfies GenesisWorkerResponse)
				},
				onRoutesReady: (start) => {
					routeStart = start
				},
			})
		} else if (message.type === "import") {
			try {
				generated = IMPORT_HEIGHTMAP.importGenesisWorld({
					params: message.params,
					onProgress: progressCb,
				})
			} finally {
				PARALLEL.dispose()
			}
		} else {
			return
		}
		if (generationSession !== historySession) return

		historyState = null
		historyRng = null
		historyTime = 0
		simulationRunning = false
		if (
			!generated.isEarthImport &&
			generated.nations &&
			generated.provinces &&
			generated.population &&
			generated.coastal &&
			generated.waterAccess &&
			generated.rivers?.visible &&
			generated.cultures &&
			generated.urbanPopulation &&
			generated.development
		) {
			progressCb("Initializing history", 95)
			historyRng = HISTORY_RNG.createHistoryRng(generated.params.seed + 99999)
			const historyStartedAt = performance.now()
			const historyTimings: StageTiming[] = []
			historyState = SIM_ENGINE.initHistory({
				timings: historyTimings,
				nations: generated.nations,
				provinces: generated.provinces,
				population: generated.population,
				urbanPopulation: generated.urbanPopulation,
				development: generated.development,
				goodShares: generated.goodShares,
				startLeader: generated.params.targetTechLevel,
				farming: generated.farming,
				coastal: generated.coastal,
				waterAccess: generated.waterAccess,
				riverVisible: generated.rivers.visible,
				r_xyz: generated.mesh.r_xyz,
				cultures: generated.cultures,
				heritages: generated.heritages,
				religions: generated.religions,
				religionGender: generated.religionGender,
				seed: generated.params.seed,
				landmarks: generated.landmarks,
				regionProvince: generated.provinces.regionProvince,
				regionAdjOffset: generated.mesh.adjOffset,
				regionAdjList: generated.mesh.adjList,
				regionIsLand: generated.isLand,
				planetRadiusKm: generated.params.planetRadiusKm,
				topography: generated.topography ?? null,
				vegetation: generated.vegetation ?? null,
				settlementRegions: generated.settlementRegions,
				settlementWaterLandmarks: generated.settlementWaterLandmarks,
				settlementPortRegions: generated.settlementPortRegions,
				routeStart,
			})
			TIMING.append({
				stage: "History initialization",
				timings: generated.timings,
				ms: performance.now() - historyStartedAt,
				children: historyTimings,
			})
			historyTime = historyState.time
		}

		progressCb("Preparing world", 98)
		const preparationStartedAt = performance.now()
		const preparationTimings: StageTiming[] = []
		lastGeneratedWorld = TIMING.measure({
			stage: "Pathfinding snapshot",
			timings: preparationTimings,
			fn: () => clonePathfindSeedWorld(generated),
		})
		const serialized = TIMING.measure({
			stage: "Serialization",
			timings: preparationTimings,
			fn: () => serializeWorld(generated),
		})
		const world = serialized
		TIMING.append({
			stage: "Worker preparation",
			timings: generated.timings,
			ms: performance.now() - preparationStartedAt,
			children: preparationTimings,
		})
		world.timings = generated.timings
		const journal = historyState?.journal ?? []
		self.postMessage(
			{
				type: "done",
				world,
				history: generated.isEarthImport
					? { pipeline: "earth" }
					: { pipeline: "simulation", journal },
			} satisfies GenesisWorkerResponse,
			[...buildTransferList(world), ...JOURNAL.transferList(journal)],
		)
		if (historyState) JOURNAL.releaseSent(historyState)
	} catch (error) {
		if (generationSession !== historySession) return
		const err = error instanceof Error ? error : new Error(String(error))
		self.postMessage({
			type: "error",
			message: err.message,
			stack: err.stack,
		} satisfies GenesisWorkerResponse)
	}
}
