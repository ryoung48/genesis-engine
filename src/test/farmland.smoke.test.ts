import { describe, expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { ICON_CLEARANCE } from "@/ui/genesis/renderer/terrain-icon-overlay/clearance"
import { TERRAIN_ICON_PLACEMENT } from "@/ui/genesis/renderer/terrain-icon-overlay/placement"
import { FARMLAND } from "@/ui/genesis/shared/farmland"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

const ROWS = 100
const COLUMNS = 200
const COUNT = ROWS * COLUMNS
const climate = (name: (typeof PASTA.pastaLabels)[number]) =>
	PASTA.pastaLabels.indexOf(name)
const regionAt = (row: number, column: number) => row * COLUMNS + column

function source(): TerrainIconSource {
	const r_xyz = new Float32Array(COUNT * 3)
	const adjOffset = new Int32Array(COUNT + 1)
	const adjList: number[] = []
	for (let row = 0; row < ROWS; row++)
		for (let column = 0; column < COLUMNS; column++) {
			const region = regionAt(row, column)
			const lat = (Math.PI * (row + 0.5)) / ROWS - Math.PI / 2
			const lon = (2 * Math.PI * column) / COLUMNS - Math.PI
			r_xyz.set(
				[
					Math.cos(lat) * Math.cos(lon),
					Math.cos(lat) * Math.sin(lon),
					Math.sin(lat),
				],
				3 * region,
			)
			adjList.push(regionAt(row, (column + 1) % COLUMNS))
			adjList.push(regionAt(row, (column + COLUMNS - 1) % COLUMNS))
			if (row > 0) adjList.push(region - COLUMNS)
			if (row < ROWS - 1) adjList.push(region + COLUMNS)
			adjOffset[region + 1] = adjList.length
		}
	return {
		observed: false,
		world: {
			mesh: {
				numRegions: COUNT,
				r_xyz,
				adjOffset,
				adjList: Int32Array.from(adjList),
			},
			elevation: new Float32Array(COUNT),
			isLand: new Uint8Array(COUNT).fill(1),
			topography: new Uint8Array(COUNT).fill(CLASSIFICATION.topoFlat),
			pastaClimate: new Uint8Array(COUNT).fill(climate("CDa")),
			volcanism: { volcanoes: new Int32Array() },
			oasis: null,
			river: new Uint8Array(COUNT),
			wetland: null,
			lakeKind: new Uint8Array(COUNT),
		},
	}
}

const TOWN = regionAt(50, 100)
const REACH = 0.1

function farmedRegions(from: TerrainIconSource): number[] {
	const xyz = from.world.mesh.r_xyz.slice(3 * TOWN, 3 * TOWN + 3)
	const { id } = FARMLAND.fields({
		source: from,
		towns: { xyz, reach: Float32Array.of(REACH) },
	})
	return [
		...new Set(
			Array.from(id, (field) =>
				Math.floor(field / TERRAIN_ICONS.copiesPerRegion),
			),
		),
	]
}

describe("farmland", () => {
	it("surrounds a town but stays within its reach", () => {
		const from = source()
		const { r_xyz } = from.world.mesh
		const farmed = farmedRegions(from)
		expect(farmed).toContain(TOWN)
		expect(farmed.length).toBeGreaterThan(8)
		for (const region of farmed) {
			const distance = Math.hypot(
				...[0, 1, 2].map(
					(axis) => r_xyz[3 * region + axis] - r_xyz[3 * TOWN + axis],
				),
			)
			expect(distance).toBeLessThanOrEqual(REACH)
		}
	})

	it("leaves out mountains, sea and dry land without a river", () => {
		const from = source()
		const [mountain, sea, desert, valley] = [1, -1, COLUMNS, -COLUMNS].map(
			(step) => TOWN + step,
		)
		from.world.topography[mountain] = CLASSIFICATION.topoMountain
		from.world.isLand[sea] = 0
		from.world.pastaClimate[desert] = climate("Aha")
		from.world.pastaClimate[valley] = climate("Aha")
		from.world.river[valley] = 1
		const farmed = farmedRegions(from)
		expect(farmed).toContain(valley)
		for (const region of [mountain, sea, desert])
			expect(farmed).not.toContain(region)
	})

	it("clears the trees a field covers and leaves the rest", () => {
		const from = source()
		const view = { kind: "map", projectionLatitudeDeg: 0 } as const
		const all = <T>(tiers: Iterable<T>) => [...tiers].at(-1)!
		const xyz = from.world.mesh.r_xyz.slice(3 * TOWN, 3 * TOWN + 3)
		const towns = { xyz, reach: Float32Array.of(REACH) }
		const fields = all(
			TERRAIN_ICON_PLACEMENT.place({
				sites: FARMLAND.fields({ source: from, towns }),
				view,
			}),
		)
		const trees = all(
			TERRAIN_ICON_PLACEMENT.place({ sites: TERRAIN_ICONS.build(from), view }),
		)
		const cleared = ICON_CLEARANCE.cleared({
			tier: trees,
			grid: ICON_CLEARANCE.gridOf(fields),
		})
		const count = cleared.filter((value, k) => k % 2 === 1 && value > 0).length
		expect(count).toBeGreaterThan(0)
		expect(count).toBeLessThan(trees.icon.length / 4 / 10)
	})
})
