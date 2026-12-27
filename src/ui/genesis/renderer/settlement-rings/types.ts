import type * as THREE from "three"

export interface RingLook {
	isCapital: boolean
	/** Which of the drawings of the same mark to use. */
	variant: number
}

export interface DrawRingParams extends RingLook {
	/** Width of the drawing in pixels. */
	size: number
}

export interface LoopParams {
	radius: number
	/** Rolls the unevenness of the hand. */
	roll: () => number
}

export interface ApplySettlementRingsParams {
	group: THREE.Group
}
