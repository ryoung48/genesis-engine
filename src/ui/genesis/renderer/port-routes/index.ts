import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type {
	RouteEdge,
	SerializedRouteKind,
} from "@/model/society/infrastructure/transport/types"
import type {
	PortRoutes,
	PortRoutesParams,
} from "@/ui/genesis/renderer/port-routes/types"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"

// Roads reach the shore through the center of the port's region, because a
// straight line from the next region can cross water.
function connect({ world, network }: PortRoutesParams): PortRoutes {
	const { mesh, routes, settlementRegions, settlementPortRegions } = world
	const best = new Map<number, SerializedRouteKind>()
	TRANSPORT.forEachRoute({
		routes,
		callback: ({ fromProvince, toProvince, kind }) => {
			for (const province of [fromProvince, toProvince]) {
				const region = settlementRegions?.[province] ?? -1
				if (region < 0 || (settlementPortRegions?.[province] ?? -1) < 0)
					continue
				const known = best.get(region)
				if (known === undefined || kind < known) best.set(region, kind)
			}
		},
	})
	const ports = [...best.keys()]
	const count = mesh.r_xyz.length / 3
	const pointOf = new Map(ports.map((region, i) => [region, count + i]))
	const edges: RouteEdge[] = []
	TRANSPORT.forEachEdge({
		network,
		callback: ({ fromRegion, toRegion, kind, usage, weight }) => {
			const sea = kind === TRANSPORT.ROUTE_SEA
			edges.push({
				fromRegion: (sea && pointOf.get(fromRegion)) || fromRegion,
				toRegion: (sea && pointOf.get(toRegion)) || toRegion,
				kind,
				usage,
				weight,
			})
		},
	})
	for (const [region, kind] of best) {
		if (kind === TRANSPORT.ROUTE_SEA) continue
		edges.push({
			fromRegion: region,
			toRegion: pointOf.get(region)!,
			kind,
			usage: 1,
			weight: 0,
		})
	}

	const sites = SETTLEMENT_SITES.place(world).mesh.r_xyz
	const r_xyz = new Float32Array(3 * (count + ports.length))
	const elevation = new Float32Array(count + ports.length)
	r_xyz.set(mesh.r_xyz)
	elevation.set(world.elevation)
	ports.forEach((region, i) => {
		r_xyz.set(sites.subarray(3 * region, 3 * region + 3), 3 * (count + i))
		elevation[count + i] = world.elevation[region]
	})
	return { network: TRANSPORT.packNetwork(edges), r_xyz, elevation }
}

export const PORT_ROUTES = { connect }
