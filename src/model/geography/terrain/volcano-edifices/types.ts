import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { Eruption } from "@/model/geography/terrain/eruptions/types"
import type { PlumeRecord } from "@/model/geography/terrain/plumes/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type VolcanoKind = "hotspot" | "landHotspot" | "arc" | "andean" | "rift"

export interface VolcanoSite {
	cell: number
	kind: VolcanoKind
	heightKm: number
	radiusKm: number
	ageMyr: number
	strike: Vec3 | null
	floorKm: number | null
	active: boolean
	supervolcano: boolean
}

export interface Edifice {
	kind: VolcanoKind
	active: boolean
	pos: Vec3
	axis: Vec3
	heightKm: number
	radiusKm: number
	rounded: number
	aspect: number
	reachKm: number
	ribFade: number
	floorKm: number | null
	shape: Float32Array
	supervolcano: boolean
	siteIndex: number
	primary: boolean
}

export interface HotspotSitesParams {
	crust: CrustRaster
	seaAgeMyr: Float32Array
}

export interface LandHotspotSitesParams {
	crust: CrustRaster
	plumes: PlumeRecord
}

export interface ChooseSupervolcanoesParams {
	crust: CrustRaster
	sites: VolcanoSite[]
	seed: number
}

export interface BuildEdificesParams {
	space: SimSpace
	sites: VolcanoSite[]
	seed: number
	meshEdgeKm: number
}

export interface StampEdificesParams {
	mesh: SphereMesh
	planetRadiusKm: number
	edifices: Edifice[]
	seed: number
	heightKm: Float32Array
	continentalRegion: Uint8Array
}

export interface StampResult {
	addedKm: Float32Array
	hotspotKm: Float32Array
	kindAt: Uint8Array
	activity: Float32Array
	count: number
	ventRegion: Int32Array
}

export interface ConeAtParams {
	edifice: Edifice
	px: number
	py: number
	pz: number
	groundKm: number
	radiusKm: number
	noise: { noise3D: (x: number, y: number, z: number) => number }
}

export interface HotspotExposureSummary {
	threshold: number
	activeCells: number
	aboveWaterBeforeFlood: number
	aboveWaterAfterFlood: number
}

export interface GenesisVolcanism {
	/** Land regions that hold an active volcano; supervolcanoes are left out, because they are calderas, not cones. */
	volcanoes: Int32Array
	hotspot: Float32Array
	eruptions: Eruption[]
	// [JUSTIFICATION]: filled after the final land mask exists, so the stamper cannot supply it.
	hotspotExposure?: HotspotExposureSummary
}
