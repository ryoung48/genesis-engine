import type { Walker } from "@/model/geography/lid/walks/types"
import type {
	Grain,
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Rift extends TrackFrame {
	track: Track
	halfKm: Float32Array
	fresh: boolean
	lane: number
}

export interface Gulf {
	rift: Rift
	mouthKm: number
	inward: 1 | -1
	reachKm: number
}

export interface RiftVent {
	rift: Rift
	alongKm: number
	acrossKm: number
	at: Vec3
	strike: Vec3
	sea: boolean
	swellKm: number
	longKm: number
	wideKm: number
}

export interface PlanRiftsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface PlanFreshParams extends PlanRiftsParams {
	rifts: Rift[]
}

export interface RiftSite {
	mesh: SphereMesh
	rng: () => number
	inlandAt: (at: Vec3) => number
	wander: (km: number, lane: number) => number
	grain: Grain
}

export interface OpenSiteParams extends PlanRiftsParams {
	salt: number
}

export interface LandfallParams {
	track: Track
	inlandAt: (at: Vec3) => number
}

export interface Landfall {
	coast: number
	end: number
}

export interface FreshRoute {
	track: Track
	coast: number
	landing: Vec3
}

export interface DrawTrackParams {
	site: RiftSite
	start: Walker
	lengthKm: number
}

export interface MakeRiftParams {
	site: RiftSite
	track: Track
	halfAt: (km: number) => number
	fresh: boolean
	lane: number
}

export interface BestTrackParams {
	tries: number
	draw: () => Track
	score: (track: Track) => number
}

export interface TaperParams {
	km: number
	lengthKm: number
}

export interface BandParams {
	mesh: SphereMesh
	seed: number
	rifts: Rift[]
}

export interface CutCoastsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	rifts: Rift[]
}

export interface PlaceRiftVentsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	gulfKm: Float32Array
	rifts: Rift[]
}

export interface GrabenParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	heightKm: Float32Array
	rifts: Rift[]
}

export interface StressParams {
	mesh: SphereMesh
	rifts: Rift[]
}
