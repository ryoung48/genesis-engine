import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Probe } from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"
import type { TownSite } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** The shape that the land or the builders gave a town. */
export type Form =
	| { kind: "round" }
	/** Straight streets in a square wall, turned by some rays. */
	| { kind: "grid"; turn: number }
	/** In the bend of a river or on a headland, with water on most sides. */
	| { kind: "loop"; centre: TownPoint }
	/** Two halves that face each other over a river. */
	| { kind: "twin"; far: TownPoint }
	/** Around a height with a citadel on it. */
	| { kind: "hill" }

export interface FormParams {
	town: TownSite
	dry: boolean
	probe: Probe
	/** Radius of the town before water reshapes it, in house widths. */
	radius: number
}
