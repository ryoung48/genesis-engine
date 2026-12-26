import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { CAVES } from "@/model/geography/terrain/caves"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { KARST } from "@/model/geography/terrain/karst"
import { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import { LANDFORM_CONFIG } from "@/model/geography/terrain/landform-config"
import type {
	LandformQuantileParams,
	LandformRegionParams,
	LandformRegionScoreParams,
	LandformVentScoreParams,
} from "@/model/geography/terrain/landforms/rules/types"
import type { LandformRule } from "@/model/geography/terrain/landforms/types"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { SEABED_HABITAT } from "@/model/geography/terrain/seabed/habitat"
import { SHORE } from "@/model/geography/terrain/shore"
import { SHORE_RELIEF } from "@/model/geography/terrain/shore/relief"
import { SHORE_SETTING } from "@/model/geography/terrain/shore/setting"

const C = LANDFORM_CONFIG
const ROCK = ROCKS.code
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature

const bit = (feature: number) => 1 << (feature - 1)

const SOFT_ROCK = new Set([ROCK.young, ROCK.shale, ROCK.salt])
const LAYERED_ROCK = new Set([ROCK.sandstone, ROCK.limestone, ROCK.shale])
const HARD_ROCK = new Set([
	ROCK.granite,
	ROCK.gneiss,
	ROCK.slate,
	ROCK.shield,
	ROCK.greenstone,
	ROCK.anorthosite,
	ROCK.basalt,
	ROCK.volcanic,
	ROCK.ophiolite,
])

function perRegion({ context, fn }: LandformRegionScoreParams): Float32Array {
	const out = new Float32Array(context.mesh.numRegions)
	for (let r = 0; r < out.length; r++) out[r] = fn(r)
	return out
}

function quantile({ values, q }: LandformQuantileParams): number {
	if (values.length === 0) return Number.POSITIVE_INFINITY
	const sorted = values.slice().sort((a, b) => a - b)
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
}

function incision({ context, r }: LandformRegionParams): number {
	return context.relief.ringMeanKm[r] - context.elevationKm[r]
}

function isLocalMax({ context, r }: LandformRegionParams): boolean {
	const { adjOffset, adjList } = context.mesh
	for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++)
		if (context.elevationKm[adjList[j]] > context.elevationKm[r]) return false
	return true
}

function riverDrop({ context, r }: LandformRegionParams): number {
	const d = context.relief.downstream[r]
	return d < 0 ? 0 : context.elevationKm[r] - context.elevationKm[d]
}

function upstreamDrop({ context, r }: LandformRegionParams): number {
	const { adjOffset, adjList } = context.mesh
	let drop = 0
	for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
		const a = adjList[j]
		if (context.relief.downstream[a] !== r) continue
		drop = Math.max(drop, context.elevationKm[a] - context.elevationKm[r])
	}
	return drop
}

function waterfallScore({ context, r }: LandformRegionParams): number {
	const { isLand, rivers, surface } = context
	if (!isLand[r] || rivers.flow[r] < C.waterfallFlowM3s) return 0
	if (SOFT_ROCK.has(surface.rock[r])) return 0
	const drop = riverDrop({ context, r: r })
	if (drop < C.waterfallDropKm) return 0
	const d = context.relief.downstream[r]
	const reach = Math.max(
		C.waterfallMinReachKm,
		upstreamDrop({ context, r: r }),
		riverDrop({ context, r: d }),
	)
	if (drop < C.waterfallLipRatio * reach) return 0
	return drop * Math.sqrt(rivers.flow[r])
}

function vents({ context, fn }: LandformVentScoreParams): Float32Array {
	const out = new Float32Array(context.mesh.numRegions)
	for (const vent of context.vents)
		out[vent.region] = Math.max(out[vent.region], fn(vent))
	return out
}

function isClearOfMountains({ context, r }: LandformRegionParams): boolean {
	const { topography, relief } = context
	return (
		(topography[r] === CLASSIFICATION.topoHill ||
			topography[r] === CLASSIFICATION.topoPlateau) &&
		relief.mountainSteps[r] >= 2
	)
}

function blueHoleScore({ context, r }: LandformRegionParams): number {
	const { topography, elevationKm, karst, relief } = context
	if (topography[r] !== CLASSIFICATION.topoOcean) return 0
	if (elevationKm[r] < -C.blueHoleMaxDepthKm) return 0
	if (relief.coldestC[r] < C.blueHoleColdestC) return 0
	const { adjOffset, adjList } = context.mesh
	let best = 0
	for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
		const a = adjList[j]
		if (karst.kind[a] !== KARST.kindCode.carbonate) continue
		if (karst.activity[a] === KARST.activityCode.relict) continue
		best = Math.max(best, karst.potential[a])
	}
	return best
}

function volcanoRiseKm({ context, r }: LandformRegionParams): number {
	const { adjOffset, adjList } = context.mesh
	const around = new Set<number>()
	for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
		const a = adjList[j]
		around.add(a)
		for (let k = adjOffset[a]; k < adjOffset[a + 1]; k++) around.add(adjList[k])
	}
	around.delete(r)
	let sum = 0
	for (const a of around) sum += Math.max(0, context.elevationKm[a])
	return context.elevationKm[r] - sum / around.size
}

function badlandsScore({ context, r }: LandformRegionParams): number {
	const { surface, relief, rainfall } = context
	const rock = surface.rock[r]
	if (
		rock !== ROCK.shale &&
		(rock !== ROCK.young || surface.youngKind[r] === ROCKS.youngCode.erg)
	)
		return 0
	if (!isClearOfMountains({ context, r })) return 0
	const rain = rainfall.annual[r]
	if (rain < C.badlandsRainMm[0] || rain >= C.badlandsRainMm[1]) return 0
	const slope = context.slopeScore[r]
	if (slope < C.badlandsSlope[0] || slope >= C.badlandsSlope[1]) return 0
	if (context.elevationKm[r] > C.badlandsMaxKm) return 0
	return relief.mountainSteps[r] === 2 ? slope * C.badlandsFootBoost : slope
}

const rules: LandformRule[] = [
	{
		type: "atoll",
		group: "coast",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 400,
		maxCount: 40,
		score: (context) =>
			vents({
				context,
				fn: (vent) => {
					const top = context.elevationKm[vent.region]
					if (context.topography[vent.region] !== CLASSIFICATION.topoOcean)
						return 0
					if (vent.kind !== "hotspot" || vent.active) return 0
					if (top < C.atollTopKm[0] || top > C.atollTopKm[1]) return 0
					if (context.relief.coldestC[vent.region] < C.coralColdestC) return 0
					return 1 + top
				},
			}),
	},
	{
		type: "barrierReef",
		group: "coast",
		minCells: 8,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 6,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.seabed.habitat[r] === SEABED_HABITAT.habitatCode.coral &&
					context.seabed.share[r] >= C.reefShareMin
						? 1
						: 0,
			}),
	},
	{
		type: "fjordCoast",
		group: "coast",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 600,
		maxCount: 20,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => {
					if (context.shore.label[r] === 0) return 0
					if (context.shore.setting[r] === SHORE_SETTING.code.fjord) return 2
					return context.shore.relief[r] === SHORE_RELIEF.code.steep &&
						context.relief.absLatDeg[r] >= C.fjordAbsLatDeg &&
						!SOFT_ROCK.has(context.surface.rock[r])
						? 1
						: 0
				},
			}),
	},
	{
		type: "seaCliffs",
		group: "coast",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 20,
		score: (context) => {
			const cliff = SHORE.labelCode.cliff
			const exposures: number[] = []
			for (let r = 0; r < context.mesh.numRegions; r++)
				if (context.shore.label[r] === cliff)
					exposures.push(context.shore.exposureOpenM[r])
			const floor = quantile({ values: exposures, q: C.cliffExposureQuantile })
			return perRegion({
				context,
				fn: (r) =>
					context.shore.label[r] === cliff &&
					context.shore.exposureOpenM[r] >= floor &&
					!SOFT_ROCK.has(context.surface.rock[r])
						? context.shore.exposureOpenM[r]
						: 0,
			})
		},
	},
	{
		type: "riverDelta",
		group: "coast",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 500,
		maxCount: 20,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.rivers.terminalCoastal[r] &&
					context.rivers.flow[r] >= C.deltaFlowM3s &&
					(context.shore.setting[r] === SHORE_SETTING.code.delta ||
						context.shore.label[r] === SHORE.labelCode.deltaCoast)
						? context.rivers.flow[r]
						: 0,
			}),
	},
	{
		type: "blueHole",
		group: "coast",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 6,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => blueHoleScore({ context, r }),
			}),
	},
	{
		type: "greatWaterfall",
		group: "water",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 500,
		maxCount: 6,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.rivers.flow[r] >= C.greatWaterfallFlowM3s
						? waterfallScore({ context, r: r })
						: 0,
			}),
	},
	{
		type: "waterfall",
		group: "water",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 300,
		maxCount: 40,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.rivers.flow[r] < C.greatWaterfallFlowM3s
						? waterfallScore({ context, r: r })
						: 0,
			}),
	},
	{
		type: "canyon",
		group: "water",
		minCells: 2,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 12,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => {
					if (!context.isLand[r] || context.rivers.flow[r] < C.canyonFlowM3s)
						return 0
					if (context.rainfall.annual[r] >= C.canyonRainMm) return 0
					if (!LAYERED_ROCK.has(context.surface.rock[r])) return 0
					const depth = incision({ context, r: r })
					return depth >= C.canyonIncisionKm ? depth : 0
				},
			}),
	},
	{
		type: "gorge",
		group: "water",
		minCells: 2,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 12,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => {
					if (!context.isLand[r] || context.rivers.flow[r] < C.canyonFlowM3s)
						return 0
					if (context.rainfall.annual[r] < C.gorgeRainMm) return 0
					if (!HARD_ROCK.has(context.surface.rock[r])) return 0
					const depth = incision({ context, r: r })
					return depth >= C.canyonIncisionKm ? depth : 0
				},
			}),
	},
	{
		type: "saltFlat",
		group: "water",
		minCells: 3,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 8,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => (context.rivers.lakeKind[r] === 3 ? 1 : 0),
			}),
	},
	{
		type: "saltLake",
		group: "water",
		minCells: 2,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 8,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => (context.rivers.lakeKind[r] === 2 ? 1 : 0),
			}),
	},
	{
		type: "towerKarst",
		group: "karst",
		minCells: 2,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1000,
		maxCount: 8,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.surface.rock[r] === ROCK.limestone &&
					context.karst.karstClass[r] === KARST_CAVES.classCode.long &&
					context.karst.activity[r] !== KARST.activityCode.relict &&
					context.relief.coldestC[r] >= C.towerColdestC &&
					context.rainfall.annual[r] >= C.towerRainMm &&
					context.elevationKm[r] <= C.towerMaxKm
						? context.karst.potential[r]
						: 0,
			}),
	},
	{
		type: "stoneForest",
		group: "karst",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 4,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => {
					const rain = context.rainfall.annual[r]
					return context.surface.rock[r] === ROCK.limestone &&
						context.karst.activity[r] !== KARST.activityCode.relict &&
						context.relief.coldestC[r] >= C.stoneForestColdestC &&
						rain >= C.stoneForestRainMm[0] &&
						rain < C.stoneForestRainMm[1] &&
						context.slopeScore[r] >= C.stoneForestSlope
						? context.slopeScore[r]
						: 0
				},
			}),
	},
	{
		type: "sinkholeField",
		group: "karst",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1000,
		maxCount: 6,
		score: (context) => {
			const out = new Float32Array(context.mesh.numRegions)
			const { region, type } = context.caveSites
			for (let i = 0; i < region.length; i++) {
				const r = region[i]
				if (type[i] !== CAVES.typeCode.sinkhole) continue
				if (context.topography[r] !== CLASSIFICATION.topoFlat) continue
				if (context.relief.coldestC[r] < C.sinkholeColdestC) continue
				out[r] += 1
			}
			return out
		},
	},
	{
		type: "greatCave",
		group: "karst",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 500,
		maxCount: 5,
		score: (context) => {
			const out = new Float32Array(context.mesh.numRegions)
			const { region, type, lengthM } = context.caveSites
			for (let i = 0; i < region.length; i++) {
				if (
					type[i] !== CAVES.typeCode.solution &&
					type[i] !== CAVES.typeCode.lava
				)
					continue
				out[region[i]] = Math.max(out[region[i]], lengthM[i])
			}
			return out
		},
	},
	{
		type: "sandSea",
		group: "dry",
		minCells: 10,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1000,
		maxCount: 15,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.isLand[r] &&
					context.surface.youngKind[r] === ROCKS.youngCode.erg
						? 1
						: 0,
			}),
	},
	{
		type: "mesas",
		group: "dry",
		minCells: 3,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1000,
		maxCount: 8,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => {
					const slope = context.slopeScore[r]
					return isClearOfMountains({ context, r }) &&
						(context.surface.rock[r] === ROCK.sandstone ||
							context.surface.rock[r] === ROCK.limestone) &&
						context.rainfall.annual[r] < C.mesaRainMm &&
						context.elevationKm[r] >= C.mesaMinKm &&
						slope >= C.mesaSlope[0] &&
						slope < C.mesaSlope[1]
						? 1
						: 0
				},
			}),
	},
	{
		type: "badlands",
		group: "dry",
		minCells: 2,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1000,
		maxCount: 8,
		score: (context) =>
			perRegion({
				context,
				fn: (r) => badlandsScore({ context, r: r }),
			}),
	},
	{
		type: "riftValley",
		group: "mountain",
		minCells: 3,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 6,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.isLand[r] &&
					(context.featureMask[r] & bit(FEATURE.RIFT_VALLEY)) !== 0
						? 1
						: 0,
			}),
	},
	{
		type: "caldera",
		group: "mountain",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 500,
		maxCount: 5,
		score: (context) =>
			vents({
				context,
				fn: (vent) =>
					vent.supervolcano && context.isLand[vent.region] ? 1 : 0,
			}),
	},
	{
		type: "volcano",
		group: "mountain",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 20,
		score: (context) =>
			vents({
				context,
				fn: (vent) => {
					if (vent.supervolcano) return 0
					if (context.topography[vent.region] !== CLASSIFICATION.topoMountain)
						return 0
					const rise = volcanoRiseKm({ context, r: vent.region })
					return rise >= C.volcanoRiseKm ? rise : 0
				},
			}),
	},
	{
		type: "greatPeak",
		group: "mountain",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 800,
		maxCount: 30,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.topography[r] === CLASSIFICATION.topoMountain &&
					context.elevationKm[r] >= C.peakMinKm &&
					isLocalMax({ context, r: r })
						? context.elevationKm[r]
						: 0,
			}),
	},
	{
		type: "geyserField",
		group: "mountain",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 5,
		score: (context) =>
			vents({
				context,
				fn: (vent) => {
					if (!vent.active || !context.isLand[vent.region]) return 0
					if (vent.kind === "hotspot") return 0
					if (context.rainfall.annual[vent.region] < C.geyserRainMm) return 0
					if (vent.supervolcano) return 3
					return vent.kind === "landHotspot" ? 2 : 1
				},
			}),
	},
	{
		type: "mountainGlacier",
		group: "mountain",
		minCells: 2,
		maxCells: C.glacierMaxCells,
		spacingKm: 800,
		maxCount: 15,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.isLand[r] &&
					context.surface.glaciated[r] &&
					context.elevationKm[r] >= C.glacierMinKm
						? 1
						: 0,
			}),
	},
	{
		type: "trench",
		group: "mountain",
		minCells: 3,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 10,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					!context.isLand[r] &&
					(context.featureMask[r] & bit(FEATURE.TRENCH)) !== 0
						? -context.elevationKm[r]
						: 0,
			}),
	},
	{
		type: "impactCrater",
		group: "mountain",
		minCells: 1,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 300,
		maxCount: 12,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.craterKm[r] >= C.craterMinMarkerKm ? context.craterKm[r] : 0,
			}),
	},
	{
		type: "lavaLake",
		group: "mountain",
		minCells: 3,
		maxCells: Number.POSITIVE_INFINITY,
		spacingKm: 1500,
		maxCount: 5,
		score: (context) =>
			perRegion({
				context,
				fn: (r) =>
					context.isLand[r] &&
					(context.featureMask[r] & bit(FEATURE.LAVA_LAKE)) !== 0
						? 1
						: 0,
			}),
	},
]

export const LANDFORM_RULES = { rules }
