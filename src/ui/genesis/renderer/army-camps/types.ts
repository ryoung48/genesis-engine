import type * as THREE from "three"
import type { ArmyFrame } from "@/model/history/record/campaign/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	CampKind,
	Spot,
	TownGround,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	Place,
	PlacedSprawl,
	SprawlView,
} from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface PitchParams {
	/** The settlement markers; camps join them here. */
	group: THREE.Group
	view: SprawlView
	armies: readonly ArmyFrame[]
	/** By province. */
	styles: readonly SettlementStyle[]
	renderer: THREE.WebGLRenderer
	ground: SprawlGround
	techLevel: number
}

export interface CampTown {
	province: number
	at: Vec3
	/** Radius of its built ground, in house widths. */
	reach: number
}

/** One drawing of a camp, in house widths from its middle. */
export interface CampPiece {
	kind: CampKind
	spot: TownPoint
	size: number
}

export interface CampSite {
	at: Vec3
	/** In house widths. */
	radius: number
}

export interface LayoutParams {
	soldiers: number
	/** Whether tents stand in ranks, as drilled armies pitch them. */
	ranked: boolean
}

export interface SiegeLayoutParams {
	/** Which of the camps around the town; the first holds the commander. */
	index: number
}

export interface TownAtParams {
	army: ArmyFrame
	towns: readonly CampTown[]
}

export interface DryParams {
	pieces: readonly CampPiece[]
	/** Middle of the camp, in house widths on the plane of the spot it is laid out around. */
	middle: TownPoint
	at: Vec3
	pole: Vec3
	stretch: number
	ground: TownGround
}

export interface StockadeParams {
	/** In house widths on the plane of the spot that the camp is laid out around. */
	line: readonly TownPoint[]
	at: Vec3
	pole: Vec3
	stretch: number
	ground: TownGround
	sprawl: PlacedSprawl
	place: (spot: Spot) => Place
}

export interface CampParams extends DryParams {
	style: SettlementStyle
	sprawl: PlacedSprawl
	place: (spot: Spot) => Place
}
