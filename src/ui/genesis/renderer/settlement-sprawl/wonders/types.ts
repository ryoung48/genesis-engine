import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { WonderKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface WonderTown {
	id: number
	at: Vec3
	population: number
	style: SettlementStyle
}

export interface WondersParams {
	towns: readonly WonderTown[]
	/** Whether the towns are those of Earth, which has its own places for them. */
	earth: boolean
	/** Tells the wonders of one world from those of another. */
	seed: number
	/** Whether a town stands by the sea or a lake. */
	wet: (town: WonderTown) => boolean
	/** Whether a larger town lies so close that it would hide this one. */
	crowded: (town: WonderTown) => boolean
}

export interface WonderRule {
	kind: WonderKind
	styles: ReadonlySet<SettlementStyle>
	/** What it needs: a harbour, no water near, or neither. */
	ground: "harbour" | "dry" | "any"
}

export interface ShuffleParams {
	rules: readonly WonderRule[]
	seed: number
	/** Keeps one shuffle from following another. */
	channel: number
}
