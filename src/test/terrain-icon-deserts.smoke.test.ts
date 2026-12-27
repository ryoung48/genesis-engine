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

function plateauDesert(): TerrainIconWorld {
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
		topography: filled(CLASSIFICATION.topoPlateau),
		pastaClimate: filled(PASTA.pastaLabels.indexOf("Aha")),
		rock: filled(ROCKS.code.sandstone),
		youngKind: filled(ROCKS.youngCode.none),
		volcanism: { volcanoes: new Int32Array(0) },
		oasis: null,
		wetland: null,
		lakeKind: filled(LAKES.kindCode.none),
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

describe("desert terrain icons", () => {
	it("draws mesas only on raised, bedded rock in the desert", () => {
		const desert = plateauDesert()
		const mesas = (change: Partial<TerrainIconWorld>) =>
			regionsWith({ kind: "mesa", world: { ...desert, ...change } }).length
		expect(mesas({})).toBeGreaterThan(0.1 * COUNT)
		expect(mesas({})).toBeLessThan(0.6 * COUNT)
		expect(mesas({ rock: filled(ROCKS.code.granite) })).toBe(0)
		expect(mesas({ topography: filled(CLASSIFICATION.topoFlat) })).toBe(0)
		expect(
			mesas({ pastaClimate: filled(PASTA.pastaLabels.indexOf("CDa")) }),
		).toBe(0)
	})

	it("draws dunes on sand seas instead of mesas", () => {
		const world = {
			...plateauDesert(),
			youngKind: filled(ROCKS.youngCode.erg),
		}
		expect(regionsWith({ kind: "dune", world }).length).toBeGreaterThan(0)
		expect(regionsWith({ kind: "mesa", world })).toEqual([])
	})

	it("cracks the ground of dried lakes, but not of lakes with water", () => {
		const lakeKind = filled(LAKES.kindCode.none)
		lakeKind[7] = LAKES.kindCode.pan
		lakeKind[20] = LAKES.kindCode.salt
		const world = { ...plateauDesert(), lakeKind }
		expect(regionsWith({ kind: "cracks", world })).toEqual([7])
	})

	it("reads Earth's salt pans and mesas from the observed topography", () => {
		const eu5Topography = new Int16Array(COUNT).fill(
			EU5_TOPOGRAPHY_CATEGORIES.indexOf("mesa_wasteland"),
		)
		eu5Topography[9] = EU5_TOPOGRAPHY_CATEGORIES.indexOf("salt_pans")
		const world: TerrainIconWorld = {
			...plateauDesert(),
			rock: undefined,
			youngKind: undefined,
			topography: filled(CLASSIFICATION.topoFlat),
			eu5Topography,
		}
		expect(regionsWith({ kind: "cracks", world })).toEqual([9])
		expect(regionsWith({ kind: "mesa", world }).length).toBeGreaterThan(0)
	})
})
