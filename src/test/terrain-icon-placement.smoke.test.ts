import { describe, expect, it } from "vitest"
import { HASH } from "@/model/shared/random/hash"
import { TERRAIN_ICON_PLACEMENT } from "@/ui/genesis/renderer/terrain-icon-overlay/placement"
import type { TerrainIconView } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

const COUNT = 4000

function sites() {
	const xyz = new Float32Array(COUNT * 3)
	for (let i = 0; i < COUNT; i++) {
		const roll = (channel: number) => HASH.unit({ seed: 1, channel, salt: i })
		const z = 2 * roll(0) - 1
		const lon = 2 * Math.PI * roll(1)
		const across = Math.sqrt(1 - z * z)
		xyz.set([across * Math.cos(lon), across * Math.sin(lon), z], 3 * i)
	}
	return {
		id: Int32Array.from({ length: COUNT }, (_, i) => i),
		copy: new Uint8Array(COUNT),
		infill: new Uint8Array(COUNT),
		kind: new Uint8Array(COUNT).fill(TERRAIN_ICONS.kinds.indexOf("oak")),
		group: new Uint8Array(COUNT),
		seaDistance: new Float32Array(COUNT).fill(Infinity),
		spacingPx: new Float32Array(COUNT).fill(9),
		scale: new Float32Array(COUNT).fill(1),
		xyz,
		elevation: new Float32Array(COUNT),
		closeOnly: new Uint8Array(COUNT),
		numRegions: COUNT,
	}
}

const VIEWS: TerrainIconView[] = [
	{ kind: "globe", raised: true },
	{ kind: "map", projectionLatitudeDeg: 0 },
]

describe("terrain icon placement", () => {
	it.each(
		VIEWS,
	)("leaves out of each $kind tier only icons that are hidden at its size", (view) => {
		const tiers = [...TERRAIN_ICON_PLACEMENT.place({ sites: sites(), view })]
		const all = tiers[tiers.length - 1]
		const shownAt = (icon: Float32Array, size: number) =>
			icon.filter((value, k) => k % 4 === 1 && value > size).length
		expect(all.above).toBe(0)
		expect(tiers.length).toBeGreaterThan(2)
		expect(tiers[0].icon.length).toBeLessThan(all.icon.length / 4)
		for (const [k, { above, anchor, tile, icon }] of tiers.entries()) {
			expect(icon.length / 4).toBe(shownAt(all.icon, above * 1.001))
			expect(anchor.length / 3).toBe(icon.length / 4)
			expect(tile.length / 4).toBe(icon.length / 4)
			if (k > 0) expect(above).toBeLessThan(tiers[k - 1].above)
		}
	})
})
