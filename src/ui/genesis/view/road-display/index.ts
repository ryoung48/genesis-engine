import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type { RoadDisplayParams } from "@/ui/genesis/view/road-display/types"

function of({ world, routes, urbanPopulation, visible }: RoadDisplayParams) {
	return {
		routes: TRANSPORT.packRoutes(routes),
		network:
			visible && world.provinces
				? TRANSPORT.packNetwork(
						ROUTES.network({
							routes,
							state: world.provinces,
							urbanPopulation,
						}),
					)
				: null,
	}
}
export const ROAD_DISPLAY = { of }
