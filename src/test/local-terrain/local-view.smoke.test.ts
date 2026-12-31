import { beforeAll, describe, expect, it } from "vitest"
import { LOCAL_TERRAIN } from "@/model/geography/terrain/local-terrain"
import type { LocalSurvey } from "@/model/geography/terrain/local-terrain/types"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import type { GenesisWorld } from "@/model/pipelines/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import type { LocalScenery } from "@/ui/genesis/local-terrain/client/types"
import { GROUND_COVER } from "@/ui/genesis/local-terrain/cover"
import { DRAWN_RIVERS } from "@/ui/genesis/local-terrain/drawn-rivers"
import { SCENE_FRAME } from "@/ui/genesis/local-terrain/scene/frame"
import { TRAVEL } from "@/ui/genesis/local-terrain/travel"

const SIZE = 128
const EARTH_KM = 6371
const LAST = SIZE / 4

describe("local terrain view", () => {
	let world: GenesisWorld
	let survey: LocalSurvey
	let scenery: LocalScenery
	let region: number

	beforeAll(() => {
		world = GENERATE_WORLD.generateGenesisWorld({
			params: {
				seed: 14963991,
				...DEFAULT_WORLD_PARAMS,
				tideLock: null,
				numPoints: 20_000,
			},
		})
		region = world.elevation_km.findIndex((height) => height > 1)
		survey = LOCAL_TERRAIN.survey({ world, rivers: DRAWN_RIVERS.of(world) })
		const maker = LOCAL_TERRAIN.open(survey)
		const grid = maker.place({
			center: VEC3.at({ xyz: world.mesh.r_xyz, cell: region }),
			size: SIZE,
		})
		scenery = {
			area: maker.area(grid),
			surroundings: maker.surroundings(grid),
		}
	}, 300_000)

	it("lays the surroundings around the area, close to its heights", () => {
		const { area, surroundings } = scenery
		const margin = (area.grid.i - surroundings.grid.i) / 4
		let gap = 0
		for (let y = 0; y <= LAST; y++)
			for (let x = 0; x <= LAST; x++)
				gap += Math.abs(
					area.heights[4 * y * (SIZE + 1) + 4 * x] -
						surroundings.heights[
							(y + margin) * surroundings.grid.columns + x + margin
						],
				)
		expect(gap / (LAST + 1) ** 2).toBeLessThan(0.15)
	})

	it("turns lattice points into km and back, with north up", () => {
		const frame = SCENE_FRAME.of({ spec: survey.lattice, scenery })
		const there = frame.pointsOf(frame.kmOf({ x: 100, y: 700 }))
		expect(there.x).toBeCloseTo(100, 6)
		expect(there.y).toBeCloseTo(700, 6)
		const [a, b, c, d] = frame.toKm
		expect(Math.hypot(a, b)).toBeGreaterThan(0.1)
		expect(Math.hypot(c, d)).toBeLessThan(0.3)
	})

	it("covers the ground with the plants and climate of the region it lies in", () => {
		const cover = GROUND_COVER.of({
			world: world as unknown as SerializedGenesisWorld,
			grid: scenery.surroundings.grid,
		})
		const middle = 4 * ((cover.side * cover.side - 1) / 2)
		expect(cover.climate[middle + 2]).toBeGreaterThan(0)
		expect(cover.plants[middle + 3]).toBeGreaterThanOrEqual(0)
		expect(cover.plants[middle + 3]).toBeLessThanOrEqual(1)
		expect([...cover.plants, ...cover.climate].every(Number.isFinite)).toBe(
			true,
		)
	})

	it("goes the way of the compass, and back", () => {
		const from: Vec3 = VEC3.unit([1, 1, 0.4])
		const go = (at: Vec3, toward: "north" | "south" | "east") =>
			TRAVEL.to({ from: at, toward, km: 75, radiusKm: EARTH_KM })
		expect(go(from, "north")[2]).toBeGreaterThan(from[2])
		expect(
			Math.atan2(go(from, "east")[1], go(from, "east")[0]),
		).toBeGreaterThan(Math.atan2(from[1], from[0]))
		const back = go(go(from, "north"), "south")
		expect(
			VEC3.greatCircleKm({ a: back, b: from, radiusKm: EARTH_KM }),
		).toBeLessThan(0.1)
	})
})
