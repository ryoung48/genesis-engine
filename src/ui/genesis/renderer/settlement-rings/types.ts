import type * as THREE from "three"
import type {
	LocationMark,
	SettlementIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"

export interface RingLook {
	icon: LocationMark
	/** Picks one of the drawings of the same mark, so that neighbours differ. */
	index: number
}

export interface DrawRingParams {
	icon: LocationMark
	/** Which of the drawings of the same mark to use. */
	variant: number
	/** Width of the drawing in pixels. */
	size: number
}

export interface LoopParams {
	radius: number
	/** Rolls the unevenness of the hand. */
	roll: () => number
}

export interface TraceParams {
	part: SettlementIconPart
	roll: () => number
}

export interface ApplySettlementRingsParams {
	group: THREE.Group
}
