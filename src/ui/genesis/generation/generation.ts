import type { MoonBody } from "@/model/celestial/moons/types"
import type { TideLock } from "@/model/celestial/orbit-body/types"
import type { GenesisParams } from "@/model/pipelines/types"
import { TIMING } from "@/model/shared/timing"
import type {
	GenesisWorkerRequest,
	GenesisWorkerResponse,
} from "@/model/worker-protocol/types"
import { GENERATION_PROGRESS } from "@/ui/genesis/generation/progress"
import type { GenerationRequest } from "@/ui/genesis/generation/progress/types"
import type {
	CreateWorkerParams,
	GenerateWorldParams,
	GenerationCallbacks,
	RetimeOnlyParams,
} from "@/ui/genesis/generation/types"
import { GEOMETRY_PREPARATION } from "@/ui/genesis/renderer/geometry-preparation"
import type { GeometryPreparation } from "@/ui/genesis/renderer/geometry-preparation/types"

const geometryPreparations = new WeakMap<Worker, GeometryPreparation>()

export function terminateGenerationWorker(worker: Worker | null): void {
	if (!worker) return
	geometryPreparations.get(worker)?.cancel()
	geometryPreparations.delete(worker)
	worker.terminate()
}

interface ImportHeightmapParams {
	seed: number
	targetTechLevel: number
	numPoints: number
	jitter: number
	terrainWarp: number
	smoothing: number
	hydraulicErosion: number
	thermalErosion: number
	ridgeSharpening: number
	glacialErosion: number
	seaLevel: number
	volcanism: number
	maxElevation: number
	planetRadiusKm: number
	obliquity: number
	eccentricity: number
	spectralClass: string
	starSubtype: number
	orbitalDistanceAU: number
	daysPerYear: number
	hoursPerDay: number
	tideLock: TideLock | null
	moons: MoonBody[]
	substellarLon: number
	perihelion: number
	pressure: number
	albedo?: number
	greenhouseFactor?: number
	craters: number
}

interface RealClimateRaster {
	monthly: Int16Array
	width: number
	height: number
	months: number
	scale: number
	nodata: number
}

interface RealElevationRaster {
	raster: Int16Array
	width: number
	height: number
	scale: number
	nodata: number
}

interface Eu5CategoricalRaster {
	raster: Int16Array
	width: number
	height: number
	nodata: number
	categories: string[]
}

interface IdRaster {
	raster: Int16Array
	width: number
	height: number
	nodata: number
}

export function loadImageAsGrayscale(
	src: string | File,
): Promise<{ grayscale: Uint8Array; width: number; height: number }> {
	return new Promise((resolve, reject) => {
		const img = new Image()
		img.onload = () => {
			const canvas = document.createElement("canvas")
			canvas.width = img.width
			canvas.height = img.height
			const ctx = canvas.getContext("2d")!
			ctx.drawImage(img, 0, 0)
			const data = ctx.getImageData(0, 0, img.width, img.height).data
			const grayscale = new Uint8Array(img.width * img.height)
			for (let i = 0; i < grayscale.length; i++) {
				grayscale[i] = Math.round(
					0.299 * data[i * 4] +
						0.587 * data[i * 4 + 1] +
						0.114 * data[i * 4 + 2],
				)
			}
			resolve({ grayscale, width: img.width, height: img.height })
		}
		img.onerror = () => reject(new Error("Failed to load image"))
		if (typeof src === "string") {
			img.src = src
		} else {
			img.src = URL.createObjectURL(src)
		}
	})
}

function createWorker({
	callbacks,
	onDone,
	failLabel,
	request,
	reuse,
}: CreateWorkerParams): Worker {
	const previous = callbacks.workerRef.current
	callbacks.onTerrainPreview(null)
	const worker =
		reuse && previous
			? previous
			: (() => {
					terminateGenerationWorker(previous)
					return new Worker(
						new URL("../../../model/genesis.worker.ts", import.meta.url),
						{ type: "module" },
					)
				})()
	callbacks.workerRef.current = worker
	const progress = GENERATION_PROGRESS.create({
		request,
		setProgress: callbacks.setGenerationProgress,
		isCurrent: () => callbacks.workerRef.current === worker,
	})

	geometryPreparations.get(worker)?.cancel()
	const geometry = GEOMETRY_PREPARATION.create({
		onReady: (prepared) => {
			if (callbacks.workerRef.current === worker)
				callbacks.onTerrainPreview(prepared)
		},
		onError: (error) => {
			if (callbacks.workerRef.current !== worker) return
			callbacks.onTerrainPreview(null)
			console.error("Geometry preparation failed", error)
			progress.stop()
			callbacks.setGenerationLabel(failLabel)
			callbacks.setGenerating(false)
			worker.terminate()
			callbacks.workerRef.current = null
		},
	})
	geometryPreparations.set(worker, geometry)

	worker.onmessage = async (event: MessageEvent<GenesisWorkerResponse>) => {
		if (callbacks.workerRef.current !== worker) return
		const message = event.data
		if (callbacks.workerRef.current !== worker) return
		if (message.type === "terrain-ready") {
			geometry.start(message.terrain)
			return
		}
		if (message.type === "progress") {
			callbacks.setGenerationLabel(message.label)
			progress.update({ stage: message.stage, percent: message.pct })
			return
		}
		if (message.type === "done") {
			geometry.start(message.world)
			const waitStartedAt = performance.now()
			const prepared = await geometry.result
			if (!prepared || callbacks.workerRef.current !== worker) return
			message.world.precomputedTerrainGeometry = prepared.terrain
			message.world.precomputedMapGeometry = prepared.map
			message.world.timings ??= []

			TIMING.append({
				stage: "Geometry wait",
				timings: message.world.timings,
				ms: performance.now() - waitStartedAt,
				children: [],
			})
			geometryPreparations.delete(worker)
			progress.complete(message.world.timings ?? [])
			onDone(message)
			return
		}
		if (message.type === "error") {
			geometry.cancel()
			callbacks.onTerrainPreview(null)
			progress.stop()
			console.error("Genesis worker failed", message.message, message.stack)
			callbacks.setGenerationLabel(failLabel)
			callbacks.setGenerating(false)
			return
		}
		if (message.type === "pathfind-result") {
			callbacks.onPathfindResult?.({
				pathRegions: message.pathRegions,
				distanceKm: message.distanceKm,
				landKm: message.landKm,
				seaKm: message.seaKm,
				travelDays: message.travelDays,
				reachable: message.reachable,
			})
			return
		}
	}

	worker.onerror = (event: ErrorEvent) => {
		geometry.cancel()
		callbacks.onTerrainPreview(null)
		progress.stop()
		const detail =
			event.message ||
			(event.error instanceof Error ? event.error.message : undefined) ||
			[event.filename, event.lineno, event.colno]
				.filter((value) => value !== undefined && value !== 0 && value !== "")
				.join(":") ||
			"Unknown worker error"
		console.error("Genesis worker crashed", detail, event.error)
		callbacks.setGenerationLabel(failLabel)
		callbacks.setGenerating(false)
		worker.terminate()
		if (callbacks.workerRef.current === worker)
			callbacks.workerRef.current = null
	}

	return worker
}

function isRetimeOnly({ previous, next }: RetimeOnlyParams): boolean {
	if (!previous || previous.targetTechLevel === next.targetTechLevel)
		return false
	const keys = Object.keys(next) as (keyof GenesisParams)[]
	return keys.every(
		(key) =>
			key === "targetTechLevel" ||
			JSON.stringify(previous[key]) === JSON.stringify(next[key]),
	)
}

export function generateWorld({
	overrideSeed,
	overrides,
	currentParams,
	callbacks,
}: GenerateWorldParams): void {
	const previous = callbacks.previousParams()
	callbacks.setGenerating(true)
	callbacks.setGenerationProgress(0)
	callbacks.setGenerationLabel("Starting generation...")
	callbacks.setSeed(overrideSeed)
	callbacks.setWorld(null)

	const tideLock =
		overrides?.tideLock !== undefined
			? overrides.tideLock
			: currentParams.tideLock
	const params = {
		seed: overrideSeed,
		numPoints: overrides?.numPoints ?? currentParams.numPoints,
		numPlates: overrides?.numPlates ?? currentParams.numPlates,
		landDistribution:
			overrides?.landDistribution ?? currentParams.landDistribution,
		continentSizeVariety:
			overrides?.continentSizeVariety ?? currentParams.continentSizeVariety,
		landCoverage: overrides?.landCoverage ?? currentParams.landCoverage,
		planetRadiusKm: overrides?.planetRadiusKm ?? currentParams.planetRadiusKm,
		obliquity: overrides?.obliquity ?? currentParams.obliquity,
		eccentricity: overrides?.eccentricity ?? currentParams.eccentricity,
		perihelion: overrides?.perihelion ?? currentParams.perihelion,
		spectralClass: overrides?.spectralClass ?? currentParams.spectralClass,
		starSubtype: overrides?.starSubtype ?? currentParams.starSubtype,
		orbitalDistanceAU:
			overrides?.orbitalDistanceAU ?? currentParams.orbitalDistanceAU,
		daysPerYear: overrides?.daysPerYear ?? currentParams.daysPerYear,
		hoursPerDay: overrides?.hoursPerDay ?? currentParams.hoursPerDay,
		pastaGintThreshold:
			overrides?.pastaGintThreshold ?? currentParams.pastaGintThreshold,
		pressure: overrides?.pressure ?? currentParams.pressure,
		albedo: overrides?.albedo ?? currentParams.albedo,
		greenhouseFactor:
			overrides?.greenhouseFactor ?? currentParams.greenhouseFactor,
		tideLock,
		moons: overrides?.moons ?? currentParams.moons,
		substellarLon: overrides?.substellarLon ?? currentParams.substellarLon,
		jitter: overrides?.jitter ?? currentParams.jitter,
		roughness: overrides?.roughness ?? currentParams.roughness,
		terrainWarp: overrides?.terrainWarp ?? currentParams.terrainWarp,
		smoothing: overrides?.smoothing ?? currentParams.smoothing,
		hydraulicErosion:
			overrides?.hydraulicErosion ?? currentParams.hydraulicErosion,
		thermalErosion: overrides?.thermalErosion ?? currentParams.thermalErosion,
		ridgeSharpening:
			overrides?.ridgeSharpening ?? currentParams.ridgeSharpening,
		glacialErosion: overrides?.glacialErosion ?? currentParams.glacialErosion,
		seaLevel: overrides?.seaLevel ?? currentParams.seaLevel,
		volcanism: overrides?.volcanism ?? currentParams.volcanism,
		maxElevation: overrides?.maxElevation ?? currentParams.maxElevation,
		craters: overrides?.craters ?? currentParams.craters,
		targetTechLevel:
			overrides?.targetTechLevel ?? currentParams.targetTechLevel,
	} as GenesisParams

	const retime =
		callbacks.workerRef.current !== null &&
		isRetimeOnly({ previous, next: params })
	const progressRequest: GenerationRequest = { type: "generate", params }
	const request: GenesisWorkerRequest = retime
		? { type: "retime", targetTechLevel: params.targetTechLevel }
		: progressRequest
	requestAnimationFrame(() => {
		const worker = createWorker({
			reuse: retime,
			callbacks,
			onDone: (message) => {
				callbacks.setWorld(message.world)
				callbacks.onHistoryRecord(
					message.history.pipeline === "chronicle"
						? message.history.record
						: null,
				)
				callbacks.setGenerationLabel("Done")
				callbacks.setGenerationProgress(100)
				callbacks.setGenerating(false)
				callbacks.onGenerationComplete?.()
				// Keep the worker alive to serve pathfind requests.
			},
			failLabel: "Generation failed",
			request: progressRequest,
		})
		worker.postMessage(request)
	})
}

export function importHeightmap(
	grayscale: Uint8Array,
	imageWidth: number,
	imageHeight: number,
	importParams: ImportHeightmapParams,
	callbacks: GenerationCallbacks,
	coastlineMask?: { mask: Uint8Array; width: number; height: number },
	lakeMask?: { mask: Uint8Array; width: number; height: number },
	riverLines?: { points: number[]; strokeweig: number; name?: string | null }[],
	realProvinces?: { name: string; lon: number; lat: number; weight: number }[],
	realClimate?: RealClimateRaster,
	realPrecip?: RealClimateRaster,
	realCloudCover?: RealClimateRaster,
	realDtr?: RealClimateRaster,
	realVaporPressure?: RealClimateRaster,
	realWindU?: RealClimateRaster,
	realWindV?: RealClimateRaster,
	realCurrentU?: RealClimateRaster,
	realCurrentV?: RealClimateRaster,
	realSstAnomaly?: RealClimateRaster,
	realElevation?: RealElevationRaster,
	eu5Topography?: Eu5CategoricalRaster,
	eu5Vegetation?: Eu5CategoricalRaster,
	eu5Climate?: Eu5CategoricalRaster,
	eu4Provinces?: IdRaster,
	eu4ProvinceFallbackSeeds?: { id: number; lon: number; lat: number }[],
	lakeNames?: { name: string; ring: [number, number][] }[],
): void {
	callbacks.setGenerating(true)
	callbacks.setGenerationProgress(0)
	callbacks.setGenerationLabel("Importing heightmap...")
	callbacks.setWorld(null)

	const request: GenesisWorkerRequest = {
		type: "import",
		params: {
			seed: importParams.seed as number,
			targetTechLevel: importParams.targetTechLevel,
			numPoints: importParams.numPoints as number,
			jitter: importParams.jitter as number,
			grayscale,
			imageWidth,
			imageHeight,
			coastlineMask: coastlineMask?.mask,
			maskWidth: coastlineMask?.width,
			maskHeight: coastlineMask?.height,
			lakeMask: lakeMask?.mask,
			lakeMaskWidth: lakeMask?.width,
			lakeMaskHeight: lakeMask?.height,
			riverLines,
			lakeNames,
			realProvinces,
			realClimateMonthly: realClimate?.monthly,
			realClimateWidth: realClimate?.width,
			realClimateHeight: realClimate?.height,
			realClimateMonths: realClimate?.months,
			realClimateScale: realClimate?.scale,
			realClimateNoData: realClimate?.nodata,
			realPrecipMonthly: realPrecip?.monthly,
			realPrecipWidth: realPrecip?.width,
			realPrecipHeight: realPrecip?.height,
			realPrecipMonths: realPrecip?.months,
			realPrecipScale: realPrecip?.scale,
			realPrecipNoData: realPrecip?.nodata,
			realCloudCoverMonthly: realCloudCover?.monthly,
			realCloudCoverWidth: realCloudCover?.width,
			realCloudCoverHeight: realCloudCover?.height,
			realCloudCoverMonths: realCloudCover?.months,
			realCloudCoverScale: realCloudCover?.scale,
			realCloudCoverNoData: realCloudCover?.nodata,
			realDtrMonthly: realDtr?.monthly,
			realDtrWidth: realDtr?.width,
			realDtrHeight: realDtr?.height,
			realDtrMonths: realDtr?.months,
			realDtrScale: realDtr?.scale,
			realDtrNoData: realDtr?.nodata,
			realVaporPressureMonthly: realVaporPressure?.monthly,
			realVaporPressureWidth: realVaporPressure?.width,
			realVaporPressureHeight: realVaporPressure?.height,
			realVaporPressureMonths: realVaporPressure?.months,
			realVaporPressureScale: realVaporPressure?.scale,
			realVaporPressureNoData: realVaporPressure?.nodata,
			realWindUMonthly: realWindU?.monthly,
			realWindVMonthly: realWindV?.monthly,
			realWindWidth: realWindU?.width,
			realWindHeight: realWindU?.height,
			realWindMonths: realWindU?.months,
			realWindScale: realWindU?.scale,
			realWindNoData: realWindU?.nodata,
			realCurrentUMonthly: realCurrentU?.monthly,
			realCurrentVMonthly: realCurrentV?.monthly,
			realCurrentWidth: realCurrentU?.width,
			realCurrentHeight: realCurrentU?.height,
			realCurrentMonths: realCurrentU?.months,
			realCurrentScale: realCurrentU?.scale,
			realCurrentNoData: realCurrentU?.nodata,
			realSstAnomalyMonthly: realSstAnomaly?.monthly,
			realSstAnomalyWidth: realSstAnomaly?.width,
			realSstAnomalyHeight: realSstAnomaly?.height,
			realSstAnomalyMonths: realSstAnomaly?.months,
			realSstAnomalyScale: realSstAnomaly?.scale,
			realSstAnomalyNoData: realSstAnomaly?.nodata,
			realElevationRaster: realElevation?.raster,
			realElevationWidth: realElevation?.width,
			realElevationHeight: realElevation?.height,
			realElevationScale: realElevation?.scale,
			realElevationNoData: realElevation?.nodata,
			eu5TopographyRaster: eu5Topography?.raster,
			eu5TopographyWidth: eu5Topography?.width,
			eu5TopographyHeight: eu5Topography?.height,
			eu5TopographyNoData: eu5Topography?.nodata,
			eu5VegetationRaster: eu5Vegetation?.raster,
			eu5VegetationWidth: eu5Vegetation?.width,
			eu5VegetationHeight: eu5Vegetation?.height,
			eu5VegetationNoData: eu5Vegetation?.nodata,
			eu5ClimateRaster: eu5Climate?.raster,
			eu5ClimateWidth: eu5Climate?.width,
			eu5ClimateHeight: eu5Climate?.height,
			eu5ClimateNoData: eu5Climate?.nodata,
			eu4ProvincesRaster: eu4Provinces?.raster,
			eu4ProvincesWidth: eu4Provinces?.width,
			eu4ProvincesHeight: eu4Provinces?.height,
			eu4ProvincesNoData: eu4Provinces?.nodata,
			eu4ProvinceFallbackSeeds,
			planetRadiusKm: importParams.planetRadiusKm as number,
			obliquity: importParams.obliquity as number,
			eccentricity: importParams.eccentricity as number,
			perihelion: importParams.perihelion as number,
			spectralClass: importParams.spectralClass,
			starSubtype: importParams.starSubtype,
			orbitalDistanceAU: importParams.orbitalDistanceAU,
			daysPerYear: importParams.daysPerYear as number,
			hoursPerDay: importParams.hoursPerDay as number,
			pressure: importParams.pressure as number,
			albedo: importParams.albedo,
			greenhouseFactor: importParams.greenhouseFactor,
			tideLock: importParams.tideLock,
			moons: importParams.moons,
			substellarLon: importParams.substellarLon as number,
			terrainWarp: importParams.terrainWarp as number,
			smoothing: importParams.smoothing as number,
			hydraulicErosion: importParams.hydraulicErosion as number,
			thermalErosion: importParams.thermalErosion as number,
			ridgeSharpening: importParams.ridgeSharpening as number,
			glacialErosion: importParams.glacialErosion as number,
			seaLevel: importParams.seaLevel as number,
			volcanism: importParams.volcanism as number,
			maxElevation: importParams.maxElevation as number,
			craters: importParams.craters as number,
		},
	}
	requestAnimationFrame(() => {
		const worker = createWorker({
			reuse: false,
			callbacks,
			onDone: (message) => {
				callbacks.setWorld(message.world)
				callbacks.onHistoryRecord(
					message.history.pipeline === "chronicle"
						? message.history.record
						: null,
				)
				callbacks.setGenerationLabel("Done")
				callbacks.setGenerationProgress(100)
				callbacks.setGenerating(false)
				callbacks.onGenerationComplete?.()
				// Keep worker alive for simulation
			},
			failLabel: "Import failed",
			request,
		})
		const transfer = [grayscale.buffer]
		if (coastlineMask) transfer.push(coastlineMask.mask.buffer)
		if (lakeMask) transfer.push(lakeMask.mask.buffer)
		if (realClimate) transfer.push(realClimate.monthly.buffer)
		if (realPrecip) transfer.push(realPrecip.monthly.buffer)
		if (realCloudCover) transfer.push(realCloudCover.monthly.buffer)
		if (realDtr) transfer.push(realDtr.monthly.buffer)
		if (realVaporPressure) transfer.push(realVaporPressure.monthly.buffer)
		if (realWindU) transfer.push(realWindU.monthly.buffer)
		if (realWindV) transfer.push(realWindV.monthly.buffer)
		if (realCurrentU) transfer.push(realCurrentU.monthly.buffer)
		if (realCurrentV) transfer.push(realCurrentV.monthly.buffer)
		if (realSstAnomaly) transfer.push(realSstAnomaly.monthly.buffer)
		if (realElevation) transfer.push(realElevation.raster.buffer)
		worker.postMessage(request, transfer)
	})
}
