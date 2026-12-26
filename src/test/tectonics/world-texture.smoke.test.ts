import { describe, expect, it } from "vitest"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type { GenesisWorld } from "@/model/pipelines/types"
import { landShare } from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const KINDS = [
	"young",
	"dripPlume",
	"stagnantLid",
	"squishyLid",
	"sluggishLid",
	"ridgeOnly",
] as const

function steps({ mesh, isLand, elevation_km }: GenesisWorld) {
	const { adjOffset, adjList } = mesh
	const { label, size } = INLETS.waterComponents({ mesh, isLand })
	const ocean = size.indexOf(Math.max(...size))
	const sums = { land: 0, sea: 0, coast: 0 }
	const counts = { land: 0, sea: 0 }
	for (let r = 0; r < mesh.numRegions; r++)
		for (const nb of adjList.subarray(adjOffset[r], adjOffset[r + 1])) {
			if (isLand[r] !== isLand[nb]) {
				if (label[r] === ocean) sums.coast++
				continue
			}
			const side = isLand[r] ? "land" : "sea"
			sums[side] += Math.abs(elevation_km[r] - elevation_km[nb])
			counts[side]++
		}
	return {
		land: sums.land / counts.land,
		sea: sums.sea / counts.sea,
		coast: sums.coast,
	}
}

describe("world texture", () => {
	it.each(
		KINDS,
	)("roughens the land, coast and sea floor of a %s world with Roughness", (worldAge) => {
		const make = (roughness: number) =>
			generateWorld({ seed: SEED, worldAge, roughness, numPoints: 30000 })
		const smooth = steps(make(0))
		const usual = make(DEFAULT_WORLD_PARAMS.roughness)
		const rough = steps(usual)
		expect(rough.land).toBeGreaterThan(smooth.land)
		expect(rough.sea).toBeGreaterThan(1.1 * smooth.sea)
		expect(rough.coast).toBeGreaterThan(smooth.coast)
		expect(
			Math.abs(landShare(usual) - DEFAULT_WORLD_PARAMS.landCoverage),
		).toBeLessThan(0.05)
	})
})
