import type * as THREE from "three"

export type TownRank = "town" | "city" | "capital"

export interface IconLook {
	rank: TownRank
	/** Which of the drawings of the same mark to use. */
	variant: number
}

export interface DrawIconParams extends IconLook {
	/** Width of the drawing in pixels. */
	size: number
}

export interface RankParams {
	isCapital: boolean
	population: number
}

export interface ApplySettlementIconsParams {
	group: THREE.Group
}
