import type { TownPath } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { PlannedHouse } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { WaymarkTheme } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

type Prop = Pick<PlannedHouse, "foot" | "kind" | "size">

/** Drawings that belong together, placed from the middle of their near edge. */
export interface Scene {
	props: readonly Prop[]
	walls: readonly TownPath[]
	/** Room that it takes up, in house widths. */
	width: number
	height: number
}

export interface SceneParams {
	theme: WaymarkTheme
	style: SettlementStyle
	roll: () => number
}
