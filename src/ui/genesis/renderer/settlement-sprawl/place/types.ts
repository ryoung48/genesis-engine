import type {
	Projection,
	SprawlView,
} from "@/ui/genesis/renderer/settlement-sprawl/types"

export interface PlaceViewParams {
	view: SprawlView
	/** The flat map's projection; null on the globe. */
	projection: Projection | null
}
