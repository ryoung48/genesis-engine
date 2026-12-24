import { describe, expect, it } from "vitest"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import type { LandformType } from "@/model/geography/terrain/landforms/types"
import { cachedWorld } from "@/test/tectonics/world-cache"

const SEED = 1884235247

function markers(type: LandformType): number[] {
	const sites = cachedWorld(SEED).landformSites
	if (!sites) throw new Error("world has no landform sites")
	return Array.from(sites.region).filter(
		(_, i) => sites.type[i] === LANDFORMS.typeCode[type],
	)
}

describe("landforms: markers fit the topography class", () => {
	it("keeps badlands on hills and plateaus, clear of mountains", () => {
		const { mesh, topography } = cachedWorld(SEED)
		const badlands = markers("badlands")
		expect(badlands.length).toBeGreaterThan(0)
		for (const r of badlands) {
			expect([CLASSIFICATION.topoHill, CLASSIFICATION.topoPlateau]).toContain(
				topography[r],
			)
			const around = mesh.adjList.slice(
				mesh.adjOffset[r],
				mesh.adjOffset[r + 1],
			)
			for (const a of around)
				expect(topography[a]).not.toBe(CLASSIFICATION.topoMountain)
		}
	})

	it("puts great peaks only on mountains", () => {
		const { topography } = cachedWorld(SEED)
		const peaks = markers("greatPeak")
		expect(peaks.length).toBeGreaterThan(0)
		for (const r of peaks)
			expect(topography[r]).toBe(CLASSIFICATION.topoMountain)
	})
})
