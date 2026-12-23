import type { GenesisClimate, GenesisRainfall } from "@/model/climate/types"
import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import type { GroundwaterLayers } from "@/model/geography/terrain/groundwater/types"
import type { GenesisKarst } from "@/model/geography/terrain/karst-caves/types"
import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"
import type { GenesisSurface } from "@/model/geography/terrain/rocks/types"
import type { SeabedLayers } from "@/model/geography/terrain/seabed/types"
import type { ShoreLayers } from "@/model/geography/terrain/shore/types"
import type {
	Edifice,
	VolcanoKind,
	VolcanoSite,
} from "@/model/geography/terrain/volcano-edifices/types"
import type { SphereMesh } from "@/model/mesh/types"

export type LandformType =
	| "atoll"
	| "barrierReef"
	| "fjordCoast"
	| "seaCliffs"
	| "barrierIslands"
	| "riverDelta"
	| "blackSandBeach"
	| "blueHole"
	| "greatWaterfall"
	| "waterfall"
	| "canyon"
	| "gorge"
	| "inlandDelta"
	| "riftLake"
	| "saltFlat"
	| "saltLake"
	| "depression"
	| "towerKarst"
	| "stoneForest"
	| "sinkholeField"
	| "greatCave"
	| "travertine"
	| "sandSea"
	| "mesas"
	| "badlands"
	| "inselberg"
	| "greatPeak"
	| "riftValley"
	| "caldera"
	| "floodBasalt"
	| "geyserField"
	| "mountainGlacier"
	| "tidewaterGlacier"
	| "trench"
	| "impactCrater"

export type LandformGroup = "coast" | "water" | "karst" | "dry" | "mountain"

export interface GenesisLandformSites {
	region: Int32Array
	type: Uint8Array
	rank: Uint16Array
	sizeCells: Int32Array
}

export interface LandformStats {
	counts: Record<LandformType, number>
	candidates: Record<LandformType, number>
	total: number
	stageMs: number
}

export interface LandformsResult {
	sites: GenesisLandformSites
	stats: LandformStats
}

export interface LandformVent {
	region: number
	kind: VolcanoKind
	active: boolean
	supervolcano: boolean
}

export interface LandformsComputeParams {
	mesh: SphereMesh
	seed: number
	planetRadiusKm: number
	stampedCraters: StampedCrater[]
	isLand: Uint8Array
	elevationKm: Float32Array
	slopeScore: Float32Array
	topography: Uint8Array
	featureMask: Uint32Array
	surface: Pick<GenesisSurface, "rock" | "youngKind" | "glaciated">
	climate: Pick<GenesisClimate, "temperature_monthly">
	rainfall: Pick<GenesisRainfall, "annual">
	rivers: Pick<
		GenesisRivers,
		"flow" | "terminalCoastal" | "lakeKind" | "visible"
	>
	groundwater: Pick<GroundwaterLayers, "wetlandKind">
	shore: Pick<ShoreLayers, "label" | "setting" | "relief" | "exposureOpenM">
	seabed: Pick<SeabedLayers, "habitat" | "share">
	karst: Pick<GenesisKarst, "kind" | "karstClass" | "activity" | "potential">
	caveSites: Pick<GenesisCaveSites, "region" | "type" | "lengthM">
	tidalRange: Float32Array
	volcano: Float32Array
	vents: LandformVent[]
}

export interface LandformRelief {
	coldestC: Float32Array
	absLatDeg: Float32Array
	ringMeanKm: Float32Array
	downstream: Int32Array
}

export interface LandformContext extends LandformsComputeParams {
	relief: LandformRelief
	craterKm: Float32Array
}

export interface LandformRule {
	type: LandformType
	group: LandformGroup
	minCells: number
	maxCells: number
	spacingKm: number
	maxCount: number
	score: (context: LandformContext) => Float32Array
}

export interface LandformFeature {
	region: number
	key: number
	sizeCells: number
}

export interface LandformFeaturesParams {
	mesh: SphereMesh
	score: Float32Array
	minCells: number
	maxCells: number
}

export interface LandformPickParams {
	mesh: SphereMesh
	planetRadiusKm: number
	features: LandformFeature[]
	spacingKm: number
	maxCount: number
}

export interface LandformVentsParams {
	sites: VolcanoSite[]
	edifices: Edifice[]
	ventRegion: Int32Array | null
}
