import { describe, expect, it } from "vitest"
import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"
import type {
	PackedWorlds,
	WorldComposition,
} from "@/model/celestial/galaxy/worlds/types"
import {
	buildCompositionDistribution,
	COMPOSITION_CATEGORIES,
	compositionSwatchColor,
} from "@/ui/wiki/stats/galaxy/galaxy-body-distributions"

function selection(compositions: WorldComposition[]) {
	const { codes } = GALAXY_WORLDS
	return {
		worlds: {
			group: Uint8Array.from(compositions, () =>
				codes.group.encode("terrestrial"),
			),
			composition: Uint8Array.from(compositions, codes.composition.encode),
		} as PackedWorlds,
		rows: compositions.map((_, row) => row),
	}
}

describe("composition categories", () => {
	it("includes Carbon, which generation can relabel rock/metal densities to", () => {
		expect(COMPOSITION_CATEGORIES).toContain("Carbon")
		expect(compositionSwatchColor("Carbon")).toBe("#44403c")
	})

	it("buckets carbon worlds ahead of gas envelopes in the distribution", () => {
		const buckets = buildCompositionDistribution(
			selection(["Hydrogen-Helium Envelope", "Carbon", "Mostly Rock"]),
		)
		expect(buckets.map((bucket) => bucket.label)).toEqual([
			"Mostly Rock",
			"Carbon",
			"Hydrogen-Helium Envelope",
		])
		expect(buckets.find((bucket) => bucket.label === "Carbon")?.color).toBe(
			"#44403c",
		)
	})
})
