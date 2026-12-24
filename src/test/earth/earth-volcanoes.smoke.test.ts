import { describe, expect, it } from "vitest"
import { MESH } from "@/model/mesh"
import { EARTH_VOLCANOES } from "@/model/pipelines/import-heightmap/earth-volcanoes"
import { RNG } from "@/model/shared/random/rng"

const mesh = MESH.buildSphereMesh({
	n: 20_000,
	jitter: 0.5,
	rng: RNG.createRng({ seed: 1 }),
})
const [, lonDeg, latDeg] = EARTH_VOLCANOES.known.find(
	([name]) => name === "Fuji",
) ?? ["", 0, 0]
const fuji = MESH.buildRegionSpatialIndex(mesh).nearest(lonDeg, latDeg)

describe("Earth volcanoes", () => {
	it("marks the region that holds each volcano", () => {
		const isLand = new Uint8Array(mesh.numRegions).fill(1)
		const regions = EARTH_VOLCANOES.regions({ mesh, isLand })
		expect(regions).toContain(fuji)
		expect(new Set(regions).size).toBe(regions.length)
	})

	it("moves a volcano to a land neighbour, and leaves it out when there is none", () => {
		const isLand = new Uint8Array(mesh.numRegions)
		expect(EARTH_VOLCANOES.regions({ mesh, isLand })).toHaveLength(0)
		const neighbour = mesh.adjList[mesh.adjOffset[fuji]]
		isLand[neighbour] = 1
		expect(EARTH_VOLCANOES.regions({ mesh, isLand })).toContain(neighbour)
	})
})
