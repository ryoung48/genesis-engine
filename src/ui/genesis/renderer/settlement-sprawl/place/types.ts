import type { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import type { Spot } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	Place,
	SprawlView,
} from "@/ui/genesis/renderer/settlement-sprawl/types"

export interface PlacerParams {
	view: SprawlView
}

export interface Placer {
	projection: ReturnType<typeof createMapProjection> | null
	place: (spot: Spot) => Place
}
