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
	it.each([
		"badlands",
		"mesas",
	] as const)("keeps %s on hills and plateaus, clear of mountains", (type) => {
		const { mesh, topography } = cachedWorld(SEED)
		const found = markers(type)
		expect(found.length).toBeGreaterThan(0)
		for (const r of found) {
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

	it.each([
		"greatPeak",
		"volcano",
	] as const)("puts %s only on mountains", (type) => {
		const { topography } = cachedWorld(SEED)
		const found = markers(type)
		expect(found.length).toBeGreaterThan(0)
		for (const r of found)
			expect(topography[r]).toBe(CLASSIFICATION.topoMountain)
	})

	it.each([
		"atoll",
		"blueHole",
		"barrierReef",
		"trench",
	] as const)("puts %s only in the ocean", (type) => {
		const { topography } = cachedWorld(SEED)
		const found = markers(type)
		expect(found.length).toBeGreaterThan(0)
		for (const r of found) expect(topography[r]).toBe(CLASSIFICATION.topoOcean)
	})

	it("gives a volcano one badge, apart from calderas and great peaks", () => {
		const { mesh } = cachedWorld(SEED)
		const others = new Set([...markers("caldera"), ...markers("greatPeak")])
		for (const r of markers("volcano")) {
			expect(others.has(r)).toBe(false)
			const around = mesh.adjList.slice(
				mesh.adjOffset[r],
				mesh.adjOffset[r + 1],
			)
			for (const a of around) expect(others.has(a)).toBe(false)
		}
	})
})
