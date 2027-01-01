import { expect, it } from "vitest"
import { MESH } from "@/model/mesh"
import { RNG } from "@/model/shared/random/rng"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { SHIP_PLACEMENT } from "@/ui/genesis/renderer/merchant-ships/placement"
import type { PlaceShipsParams } from "@/ui/genesis/renderer/merchant-ships/placement/types"
import { TRADE_ROUTE_POSITIONS } from "@/ui/genesis/renderer/trade-route-positions"

const mesh = MESH.buildSphereMesh({
	n: 4000,
	jitter: 0,
	rng: RNG.createRng({ seed: 7 }),
})
const regionAt = MESH.buildRegionSpatialIndex(mesh).nearest
const count = mesh.numRegions
/** Land west of the meridian, and a route from its shore far out to the east and back along the coast. */
const isLand = Uint8Array.from({ length: count }, (_, region) =>
	mesh.r_xyz[3 * region + 1] < 0 ? 1 : 0,
)
const path = [
	[-4, 0],
	[20, 0],
	[60, 10],
	[90, 30],
].map(([lon, lat]) => regionAt(lon, lat))
const route = { kind: TRANSPORT.ROUTE_SEA, pathRegions: path }
const world = {
	mesh,
	isLand,
	routes: TRANSPORT.packRoutes([{ ...route, fromProvince: 0, toProvince: 1 }]),
} as unknown as SerializedGenesisWorld
const lanes = TRADE_ROUTE_POSITIONS.compute({
	network: TRANSPORT.packNetwork(
		path.slice(1).map((region, leg) => ({
			fromRegion: path[leg],
			toRegion: region,
			kind: TRANSPORT.ROUTE_SEA,
			usage: 1,
			weight: 1,
		})),
	),
	r_xyz: mesh.r_xyz,
	elevation: new Float32Array(count),
	elevationVisible: false,
	centerLongitudeDeg: 0,
	projectionLatitudeDeg: 0,
})
const views: Pick<PlaceShipsParams, "view" | "lanes">[] = [
	{
		view: { kind: "globe", raised: false },
		lanes: lanes.globe[TRANSPORT.ROUTE_SEA],
	},
	{
		view: { kind: "map", centerLongitudeDeg: 0, projectionLatitudeDeg: 0 },
		lanes: lanes.map[TRANSPORT.ROUTE_SEA],
	},
]
const styles = ["norse", "pagoda"] as const

it.each(
	views,
)("sails ships of both ports along a route, off the land, on the $view.kind", (view) => {
	const ships = SHIP_PLACEMENT.place({ world, styles, ...view })
	expect(new Set(ships.map(({ style }) => style))).toEqual(new Set(styles))
	expect(ships.length).toBeGreaterThan(50)
	// The shore of so coarse a world strays from the meridian by half a region.
	for (const { at } of ships) expect(at.y).toBeGreaterThan(-0.03)
	expect(SHIP_PLACEMENT.place({ world, styles, ...view })).toEqual(ships)
})

it("keeps the ships of every view apart", () => {
	const ships = SHIP_PLACEMENT.place({ world, styles, ...views[0] })
	for (const least of [0.3, 0.05, 0.01]) {
		const shown = ships.filter(({ apart }) => apart >= least)
		expect(shown.length).toBeGreaterThan(1)
		for (const [i, ship] of shown.entries())
			for (const other of shown.slice(i + 1))
				expect(
					ship.at.clone().normalize().distanceTo(other.at.clone().normalize()),
				).toBeGreaterThanOrEqual(least * 0.999)
	}
})

it("sends no ships where no sea route is drawn", () => {
	expect(
		SHIP_PLACEMENT.place({
			world,
			styles,
			...views[0],
			lanes: new Float32Array(),
		}),
	).toEqual([])
})
