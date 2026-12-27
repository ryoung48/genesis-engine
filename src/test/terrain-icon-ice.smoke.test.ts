import { describe, expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { uiTerrainIcons } from "@/ui/components/tokens"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconWorld } from "@/ui/genesis/shared/terrain-icons/types"

const COUNT = 3000
const ICONS_PER_REGION = Math.max(...Object.values(uiTerrainIcons.perRegion))

function ring(): TerrainIconWorld {
	const angle = (region: number) => (2 * Math.PI * region) / COUNT
	return {
		mesh: {
			numRegions: COUNT,
			r_xyz: Float32Array.from({ length: 3 * COUNT }, (_, k) => {
				const at = angle(Math.floor(k / 3))
				return [Math.cos(at), Math.sin(at), 0.2][k % 3]
			}),
			adjOffset: Int32Array.from({ length: COUNT + 1 }, (_, r) => 2 * r),
			adjList: Int32Array.from(
				{ length: 2 * COUNT },
				(_, k) => (Math.floor(k / 2) + (k % 2 ? 1 : COUNT - 1)) % COUNT,
			),
		},
		elevation: Float32Array.from({ length: COUNT }, (_, r) => r / COUNT),
		isLand: new Uint8Array(COUNT),
		topography: new Uint8Array(COUNT),
		pastaClimate: new Uint8Array(COUNT),
		volcanism: { volcanoes: new Int32Array(0) },
		oasis: null,
		wetland: null,
		seaIceMonths: new Uint8Array(COUNT),
	}
}

function regionsOf({
	world,
	kind,
}: {
	world: TerrainIconWorld
	kind: string
}): number[] {
	const sites = TERRAIN_ICONS.build({ world, observed: false })
	const regions = [...sites.id]
		.filter((_, i) => TERRAIN_ICONS.kinds[sites.kind[i]] === kind)
		.map((id) => Math.floor(id / ICONS_PER_REGION))
	return [...new Set(regions)]
}

describe("ice icons", () => {
	it("packs long-frozen seas more densely than seasonal ones", () => {
		const floesAt = (months: number) =>
			regionsOf({
				world: { ...ring(), seaIceMonths: new Uint8Array(COUNT).fill(months) },
				kind: "floe",
			}).length
		expect(floesAt(12)).toBeGreaterThan(1.2 * floesAt(5))
		expect(floesAt(5)).toBeGreaterThan(0)
		expect(floesAt(1)).toBe(0)
	})

	it("lets icebergs drift only a little way out from the ice", () => {
		const seaIceMonths = Uint8Array.from({ length: COUNT }, (_, r) =>
			r % 30 < 10 ? 5 : 0,
		)
		const bergs = regionsOf({
			world: { ...ring(), seaIceMonths },
			kind: "iceberg",
		})
		const beyond = bergs.map((r) => r % 30).filter((at) => at >= 10)
		expect(beyond.length).toBeGreaterThan(0)
		expect(beyond.every((at) => at < 16 || at > 23)).toBe(true)
		expect(regionsOf({ world: ring(), kind: "iceberg" })).toEqual([])
	})

	it("puts glaciers on every ice-climate peak and only the highest in tundra", () => {
		const glaciersIn = (climate: "CI" | "CFa" | "CDa") =>
			regionsOf({
				world: {
					...ring(),
					isLand: new Uint8Array(COUNT).fill(1),
					topography: new Uint8Array(COUNT).fill(CLASSIFICATION.topoMountain),
					pastaClimate: new Uint8Array(COUNT).fill(
						PASTA.pastaLabels.indexOf(climate),
					),
				},
				kind: "glacier",
			}).length
		expect(glaciersIn("CI")).toBe(COUNT)
		expect(glaciersIn("CFa") / COUNT).toBeCloseTo(0.3, 1)
		expect(glaciersIn("CDa")).toBe(0)
	})
})
