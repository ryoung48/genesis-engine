import { expect, it } from "vitest"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import { OPEN_WATER } from "@/model/society/infrastructure/trade/routing/sea/open-water"
import { ROUTE_FIXTURE } from "@/test/history-run/route-fixture"

const COLUMNS = 40
const ROWS = 12
const STEP_KM = 50
const RADIUS_KM = 6371
const PORT_ROW = 10

// Two shores 1,800 km apart, with or without a coast that joins them along the
// top row.
function strait({ coast }: { coast: boolean }) {
	const count = COLUMNS * ROWS
	const at = (column: number, row: number) => row * COLUMNS + column
	const cells = Array.from({ length: count }, (_, region) => ({
		column: region % COLUMNS,
		row: Math.floor(region / COLUMNS),
	}))
	const isLand = Uint8Array.from(cells, ({ column, row }) =>
		Number(column < 2 || column >= COLUMNS - 2 || (coast && row === 0)),
	)
	const adjacency = cells.map(({ column, row }) =>
		[
			[column - 1, row],
			[column + 1, row],
			[column, row - 1],
			[column, row + 1],
		]
			.filter(([c, r]) => c >= 0 && c < COLUMNS && r >= 0 && r < ROWS)
			.map(([c, r]) => at(c, r)),
	)
	const adjOffset = new Int32Array(count + 1)
	adjacency.forEach((list, region) => {
		adjOffset[region + 1] = adjOffset[region] + list.length
	})
	const angle = STEP_KM / RADIUS_KM
	const state = ROUTES.createState({
		world: {
			mesh: {
				r_xyz: Float32Array.from(
					cells.flatMap(({ column, row }) => [
						Math.cos(row * angle) * Math.cos(column * angle),
						Math.cos(row * angle) * Math.sin(column * angle),
						Math.sin(row * angle),
					]),
				),
				adjOffset,
				adjList: Int32Array.from(adjacency.flat()),
			},
			params: { planetRadiusKm: RADIUS_KM },
			leaderLevel: 3.15,
			provinces: {
				count: 2,
				desolate: new Uint8Array(2),
				regionProvince: Int32Array.from(cells, ({ column }) =>
					column < 2 ? 0 : column >= COLUMNS - 2 ? 1 : -1,
				),
				adjOffset: Int32Array.from([0, 0, 0]),
				adjList: new Int32Array(),
			},
			nations: { sovereign: Int32Array.from([0, 1]) },
			landmarks: {
				count: 2,
				size: Int32Array.from([count, count]),
				type: new Uint8Array(2),
				regionLandmark: Int32Array.from(isLand, (land) => 1 - land),
			},
			isLand,
		},
		inputs: {
			settlementRegions: Int32Array.from([
				at(1, PORT_ROW),
				at(COLUMNS - 2, PORT_ROW),
			]),
			settlementWaterLandmarks: Int32Array.from([1, 1]),
			settlementPortRegions: Int32Array.from([
				at(2, PORT_ROW),
				at(COLUMNS - 3, PORT_ROW),
			]),
		},
	})
	return (leaderLevel: number) => {
		ROUTE_FIXTURE.advance({
			state,
			leaderLevel,
			urbanPopulation: Float32Array.from([50_000, 50_000]),
		})
		return ROUTES.stored(state).map(({ pathRegions }) => ({
			topRow: Math.min(
				...pathRegions.map((region) => Math.floor(region / COLUMNS)),
			),
			openKm: OPEN_WATER.longestKm({
				state: state.world,
				openWater: state.openWater,
				pathRegions: pathRegions.slice(1, -1),
			}),
		}))
	}
}

it("widens the limit with the leading tech level and lifts it at ocean navigation", () => {
	expect(
		[1.47, 2, 2.26, 3.15, 4, 4.09].map((leaderLevel) =>
			OPEN_WATER.limitKm({ leaderLevel }),
		),
	).toEqual([350, 350, 450, 1_000, 1_000, Number.POSITIVE_INFINITY])
})

it("sails round by the coast where the direct crossing is too wide", () => {
	const [route] = strait({ coast: true })(3.15)
	expect(route.topRow).toBeLessThanOrEqual(3)
	expect(route.openKm).toBeLessThanOrEqual(1_000)
})

it("has no route over an ocean until the limit is lifted", () => {
	const routes = strait({ coast: false })
	expect(routes(3.15)).toEqual([])
	expect(routes(4)).toEqual([])
	const [route] = routes(4.09)
	expect(route.topRow).toBe(PORT_ROW)
	expect(route.openKm).toBeGreaterThan(1_500)
})
