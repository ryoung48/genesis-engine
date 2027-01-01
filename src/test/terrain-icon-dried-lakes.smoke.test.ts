import { describe, expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { LAKES } from "@/model/geography/terrain/lakes"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { uiTerrainIcons } from "@/ui/components/tokens"
import { EU5_TOPOGRAPHY_CATEGORIES } from "@/ui/genesis/shared/colors"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconWorld } from "@/ui/genesis/shared/terrain-icons/types"

const COUNT = 600
const ICONS_PER_REGION = Math.max(...Object.values(uiTerrainIcons.perRegion))

const filled = (value: number) => new Uint8Array(COUNT).fill(value)

function flatDesert(): TerrainIconWorld {
	return {
		mesh: {
			numRegions: COUNT,
			r_xyz: Float32Array.from({ length: 3 * COUNT }, (_, k) => {
				const angle = (2 * Math.PI * Math.floor(k / 3)) / COUNT
				return [Math.cos(angle), Math.sin(angle), 0.4][k % 3]
			}),
			adjOffset: Int32Array.from({ length: COUNT + 1 }, (_, r) => 2 * r),
			adjList: Int32Array.from(
				{ length: 2 * COUNT },
				(_, k) => (Math.floor(k / 2) + (k % 2 ? 1 : COUNT - 1)) % COUNT,
			),
		},
		elevation: new Float32Array(COUNT).fill(0.3),
		isLand: filled(1),
		topography: filled(CLASSIFICATION.topoFlat),
		pastaClimate: filled(PASTA.pastaLabels.indexOf("Aha")),
		youngKind: filled(ROCKS.youngCode.none),
		volcanism: { volcanoes: new Int32Array(0) },
		oasis: null,
		wetland: null,
		lakeKind: filled(LAKES.kindCode.none),
		landforms: null,
		falls: new Map(),
		terraced: null,
		caves: null,
	}
}

function regionsWith({
	kind,
	world,
}: {
	kind: string
	world: TerrainIconWorld
}): number[] {
	const sites = TERRAIN_ICONS.build({ world, observed: false })
	const regions = [...sites.id]
		.filter((_, i) => TERRAIN_ICONS.kinds[sites.kind[i]] === kind)
		.map((id) => Math.floor(id / ICONS_PER_REGION))
	return [...new Set(regions)]
}

describe("dried lake icons", () => {
	it("cracks the ground of dried lakes, but not of lakes with water", () => {
		const lakeKind = filled(LAKES.kindCode.none)
		lakeKind[7] = LAKES.kindCode.pan
		lakeKind[20] = LAKES.kindCode.salt
		const world = { ...flatDesert(), lakeKind }
		expect(regionsWith({ kind: "cracks", world })).toEqual([7])
	})

	it("reads Earth's salt pans from the observed topography", () => {
		const eu5Topography = new Int16Array(COUNT).fill(
			EU5_TOPOGRAPHY_CATEGORIES.indexOf("flatland"),
		)
		eu5Topography[9] = EU5_TOPOGRAPHY_CATEGORIES.indexOf("salt_pans")
		const world: TerrainIconWorld = {
			...flatDesert(),
			youngKind: undefined,
			eu5Topography,
		}
		expect(regionsWith({ kind: "cracks", world })).toEqual([9])
	})
})
