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
	/** Whether a town stands by water. */
	wet: (town: WonderTown) => boolean
}

export interface WonderRule {
	kind: WonderKind
	styles: ReadonlySet<SettlementStyle>
	/** Whether it has to stand by the water. */
	harbour: boolean
}

export interface WonderPlace {
	kind: WonderKind
	lonDeg: number
	latDeg: number
}
