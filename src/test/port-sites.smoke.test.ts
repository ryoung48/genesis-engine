import { expect, it } from "vitest"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { PORT_ROUTES } from "@/ui/genesis/renderer/port-routes"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"

// Region 0 is an inland town, 1 a port and 2 its water; 1 and 2 share the
// side between triangles 0 and 1.
const world = {
	mesh: {
		numSides: 2,
		r_xyz: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
		t_xyz: new Float32Array([0.5, 0.5, 0.25, 0, 0.5, 0.75]),
		s_begin_r: new Int32Array([1, 2]),
		s_end_r: new Int32Array([2, 1]),
		s_inner_t: new Int32Array([0, 1]),
		s_outer_t: new Int32Array([1, 0]),
	},
	elevation: new Float32Array([0.5, 0.25, -1]),
	settlementRegions: new Int32Array([0, 1]),
	settlementPortRegions: new Int32Array([-1, 2]),
}
const shore = [0.25, 0.5, 0.5]
const route = (kind: 0 | 1 | 2, pathRegions: number[]) => ({
	fromProvince: 0,
	toProvince: 1,
	kind,
	pathRegions,
})
const edge = (fromRegion: number, toRegion: number, kind: 0 | 1 | 2) => ({
	fromRegion,
	toRegion,
	kind,
	usage: 1,
	weight: 1,
})

it("moves ports to the shore they share with their water and leaves other towns", () => {
	const { r_xyz } = SETTLEMENT_SITES.place(world).mesh
	expect([...r_xyz]).toEqual([1, 0, 0, ...shore, 0, 0, 1])
	expect([...world.mesh.r_xyz.slice(3, 6)]).toEqual([0, 1, 0])
})

it("ends sea routes at the shore and leads roads there through the region's center", () => {
	const { network, r_xyz, elevation } = PORT_ROUTES.connect({
		world: {
			...world,
			routes: TRANSPORT.packRoutes([
				route(TRANSPORT.ROUTE_LAND_MINOR, [0, 1]),
				route(TRANSPORT.ROUTE_SEA, [1, 2]),
			]),
		},
		network: TRANSPORT.packNetwork([
			edge(0, 1, TRANSPORT.ROUTE_LAND_MINOR),
			edge(1, 2, TRANSPORT.ROUTE_SEA),
		]),
	})
	expect([...network.fromRegion]).toEqual([0, 3, 1])
	expect([...network.toRegion]).toEqual([1, 2, 3])
	expect([...network.kind]).toEqual([
		TRANSPORT.ROUTE_LAND_MINOR,
		TRANSPORT.ROUTE_SEA,
		TRANSPORT.ROUTE_LAND_MINOR,
	])
	expect([...r_xyz.slice(9)]).toEqual(shore)
	expect(elevation[3]).toBe(0.25)
})

it("adds no spur to a port that a road only passes through", () => {
	const { network } = PORT_ROUTES.connect({
		world: { ...world, routes: null },
		network: TRANSPORT.packNetwork([edge(0, 1, TRANSPORT.ROUTE_LAND_MAJOR)]),
	})
	expect(network.kind).toHaveLength(1)
})
