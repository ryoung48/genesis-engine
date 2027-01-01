import type { TownPath } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { PlannedHouse } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	CampLand,
	CampWay,
	WaymarkTheme,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

type Prop = Pick<PlannedHouse, "foot" | "kind" | "size">

/** Drawings that belong together, placed from the middle of their near edge. */
export interface Scene {
	props: readonly Prop[]
	walls: readonly TownPath[]
	wall: "yardWall" | "rampart"
	/** Room that it takes up, in house widths. */
	width: number
	height: number
}

export interface SceneSketch extends Pick<Scene, "width" | "height"> {
	props: readonly (readonly [
		kind: Prop["kind"],
		size: number,
		x: number,
		y: number,
	])[]
	/** [JUSTIFICATION] Most scenes have no walls. */
	walls?: readonly TownPath[]
	/** [JUSTIFICATION] Only castles have more than a low yard wall. */
	wall?: Scene["wall"]
}

export interface CampParams {
	land: CampLand
	style: SettlementStyle
	way: CampWay
}

export interface ChoiceParams {
	theme: WaymarkTheme
	style: SettlementStyle
	/** [JUSTIFICATION] Only camps are built after the land they stand on. */
	land?: CampLand
	/** [JUSTIFICATION] Only camps depend on how their people live. */
	way?: CampWay
}

export interface SceneParams extends ChoiceParams {
	roll: () => number
}
