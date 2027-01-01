import type * as THREE from "three"
import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { Parts } from "@/ui/genesis/renderer/settlement-icons/architecture/types"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export type TownRank = "town" | "city" | "capital"

export interface Layer {
	parts: Parts
	scale: number
	lift: number
}

export interface IconLook {
	era: Era
	style: SettlementStyle
	rank: TownRank
	walled: boolean
	/** Which of the drawings of the same mark to use. */
	variant: number
	/** Whether smoke rises from it. */
	smoking: boolean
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
	/** Tech level of the world's leaders. */
	techLevel: number
	/** Architecture by province. */
	styles: readonly SettlementStyle[]
}

export interface ScarIconsParams {
	group: THREE.Group
	/** By province. */
	damage: ReadonlyMap<number, WarDamage>
}
