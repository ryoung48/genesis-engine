import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Probe } from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"
import type { TownSite } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** The shape that the land or the builders gave a town. */
export type Form =
	| { kind: "round" }
	/** In the bend of a river or on a headland, with water on most sides. */
	| { kind: "loop"; centre: TownPoint }
	/** Two halves that face each other over a river. */
	| { kind: "twin"; far: TownPoint }
	/** Ringed by canals that run in from its waterfront. */
	| { kind: "canal" }
	/** Up the side of a mountain whose peak leans to one side, from -1 on the left to 1 on the right. */
	| { kind: "mountain"; lean: number }
	/** Around a height with a citadel on it. */
	| { kind: "hill" }

export interface FormParams {
	town: TownSite
	dry: boolean
	probe: Probe
	/** Radius of the town before water reshapes it, in house widths. */
	radius: number
	/** Shapes already tried that found no room. */
	refused: ReadonlySet<Form["kind"]>
}
