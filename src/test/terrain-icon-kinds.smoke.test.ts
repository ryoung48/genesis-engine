import { describe, expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import { uiTerrainIcons } from "@/ui/components/tokens"
import { EU5_TOPOGRAPHY_CATEGORIES } from "@/ui/genesis/shared/colors"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconWorld } from "@/ui/genesis/shared/terrain-icons/types"

const COUNT = 600
const ICONS_PER_REGION = Math.max(...Object.values(uiTerrainIcons.perRegion))
const STEPPE = PASTA.pastaLabels.indexOf("CAb")
const FOREST = PASTA.pastaLabels.indexOf("CDa")

function ring(): TerrainIconWorld {
	const angle = (region: number) => (2 * Math.PI * region) / COUNT
	return {
		mesh: {
			numRegions: COUNT,
			r_xyz: Float32Array.from({ length: 3 * COUNT }, (_, k) => {
				const at = angle(Math.floor(k / 3))
				return [Math.cos(at), Math.sin(at), 0][k % 3]
			}),
			adjOffset: Int32Array.from({ length: COUNT + 1 }, (_, r) => 2 * r),
			adjList: Int32Array.from(
				{ length: 2 * COUNT },
				(_, k) => (Math.floor(k / 2) + (k % 2 ? 1 : COUNT - 1)) % COUNT,
			),
		},
		elevation: new Float32Array(COUNT).fill(0.3),
		isLand: new Uint8Array(COUNT).fill(1),
		topography: new Uint8Array(COUNT),
		pastaClimate: new Uint8Array(COUNT).fill(STEPPE),
		volcanism: { volcanoes: new Int32Array(0) },
		oasis: null,
		wetland: null,
		lakeKind: new Uint8Array(COUNT),
		landforms: null,
		falls: new Map(),
		terraced: null,
		caves: null,
	}
}

function build(world: TerrainIconWorld) {
	const sites = TERRAIN_ICONS.build({ world, observed: false })
	return [...sites.id].map((id, i) => ({
		region: Math.floor(id / ICONS_PER_REGION),
		kind: TERRAIN_ICONS.kinds[sites.kind[i]],
		closeOnly: sites.closeOnly[i] === 1,
	}))
}

const marshRegions = (world: TerrainIconWorld) =>
	new Set(
		build(world)
			.filter(
				({ kind, closeOnly }) =>
					!closeOnly && TERRAIN_ICONS.wetlandKinds.has(kind),
			)
			.map(({ region }) => region),
	)

describe("terrain icon kinds", () => {
	it("draws marsh on marsh topography and leaves trees on some of it in forest", () => {
		const topography = new Uint8Array(COUNT).fill(CLASSIFICATION.topoMarsh)
		const open = marshRegions({ ...ring(), topography })
		const wooded = marshRegions({
			...ring(),
			topography,
			pastaClimate: new Uint8Array(COUNT).fill(FOREST),
		})
		expect(open.size).toBe(COUNT)
		expect(wooded.size).toBeGreaterThan(0.4 * COUNT)
		expect(wooded.size).toBeLessThan(0.6 * COUNT)
	})

	it("needs less wet land along rivers than elsewhere", () => {
		const share = new Float32Array(COUNT).fill(0.2)
		const marshOf = (kind: "floodplain" | "peatBog") =>
			marshRegions({
				...ring(),
				wetland: {
					share,
					kind: new Uint8Array(COUNT).fill(WETLANDS.code[kind]),
				},
			}).size
		expect(marshOf("floodplain")).toBe(COUNT)
		expect(marshOf("peatBog")).toBe(0)
	})

	it("shows sparser wet ground up close only, by its type", () => {
		const wet = build({
			...ring(),
			wetland: {
				share: new Float32Array(COUNT).fill(0.2),
				kind: new Uint8Array(COUNT).fill(WETLANDS.code.peatBog),
			},
		}).filter(({ kind }) => kind === "bog")
		expect(wet.length).toBe(COUNT)
		expect(wet.every(({ closeOnly }) => closeOnly)).toBe(true)
	})

	it("reads Earth's wetlands from the observed topography", () => {
		const eu5Topography = new Int16Array(COUNT).fill(
			EU5_TOPOGRAPHY_CATEGORIES.indexOf("flatland"),
		)
		eu5Topography.fill(EU5_TOPOGRAPHY_CATEGORIES.indexOf("wetlands"), 100, 200)
		const marsh = [...marshRegions({ ...ring(), eu5Topography })]
		expect(marsh.length).toBe(100)
		expect(marsh.every((region) => region >= 100 && region < 200)).toBe(true)
	})

	it("draws a land region's landform in place of its other icons", () => {
		const isLand = new Uint8Array(COUNT).fill(1)
		isLand[20] = 0
		const landforms = {
			region: Int32Array.of(10, 20),
			type: Uint8Array.of(
				LANDFORMS.typeCode.canyon,
				LANDFORMS.typeCode.waterfall,
			),
		}
		const icons = build({ ...ring(), isLand, landforms })
		const drawn = icons.filter(({ kind }) => TERRAIN_ICONS.isLandform(kind))
		expect(drawn).toEqual([{ region: 10, kind: "canyon", closeOnly: true }])
		expect(icons.filter(({ region }) => region === 10)).toHaveLength(1)
	})

	it("draws a waterfall only where a river is drawn", () => {
		const landforms = {
			region: Int32Array.of(10, 20),
			type: Uint8Array.of(
				LANDFORMS.typeCode.waterfall,
				LANDFORMS.typeCode.waterfall,
			),
		}
		const falls = new Map([[20, [1, 0, 0] as [number, number, number]]])
		const icons = build({ ...ring(), landforms, falls })
		const drawn = icons.filter(({ kind }) => kind === "waterfall")
		expect(drawn).toEqual([{ region: 20, kind: "waterfall", closeOnly: true }])
		expect(icons.filter(({ region }) => region === 10).length).toBeGreaterThan(
			0,
		)
	})
})
