import type { Walker } from "@/model/geography/lid/walks/types"
import type { Bulge } from "@/model/geography/stagnant-lid/bulges/types"
import type { Ground } from "@/model/geography/stagnant-lid/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type CrackKind = "rift" | "valley"

export interface CrackPoint extends Walker {
	kind: CrackKind
	halfKm: number
	floorKm: number
}

export interface PlanCracksParams {
	mesh: SphereMesh
	seed: number
	landCoverage: number
	ground: Ground
}

export interface CrackSite {
	rng: () => number
	ground: Ground
	regionAt: (at: Vec3) => number
	shore: Vec3[]
	wander: (alongKm: number, lane: number) => number
	points: CrackPoint[]
}

export interface GrowForkParams {
	site: CrackSite
	start: Walker
	kind: CrackKind
	lengthKm: number
	halfKm: number
	floorKm: number
	leadKm: number
	depth: number
	spacingKm: readonly [number, number]
}

export interface InlandShareParams {
	site: CrackSite
	path: Walker[]
}

export interface CutRiftParams {
	site: CrackSite
	bulge: Bulge
}

export interface RiftRoute {
	walker: Walker
	gate: Vec3
	opens: boolean
	score: number
}

export interface TraceRiftParams extends CutRiftParams {
	route: RiftRoute
}

export interface ShieldGapParams {
	bulge: Bulge
	at: Vec3
}

export interface UphillParams {
	site: CrackSite
	from: Vec3
	field: Float32Array
}

export interface SeedValleysParams {
	site: CrackSite
	landCoverage: number
}

export interface CarveCracksParams {
	mesh: SphereMesh
	heightKm: Float32Array
	cracks: CrackPoint[]
}

export interface CarvedCracks {
	touched: Uint8Array
	rift: Uint8Array
	valley: Uint8Array
}

export interface TurnedParams extends Walker {
	angle: number
}

export interface WindParams {
	walker: Walker
	bend: number
}
