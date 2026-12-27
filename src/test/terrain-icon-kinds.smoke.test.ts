import { describe, expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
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
	}
}

function build(world: TerrainIconWorld) {
	const sites = TERRAIN_ICONS.build({ world, observed: false })
	return [...sites.id].map((id, i) => ({
		region: Math.floor(id / ICONS_PER_REGION),
		kind: TERRAIN_ICONS.kinds[sites.kind[i]],
		group: TERRAIN_ICONS.groups[sites.group[i]],
		edgeDistance: sites.edgeDistance[i],
	}))
}

const marshRegions = (world: TerrainIconWorld) =>
	new Set(
		build(world)
			.filter(({ kind }) => kind === "marsh")
			.map(({ region }) => region),
	)

describe("terrain icon kinds", () => {
	it("draws marsh on part of the marsh topography, and on less of it in forest", () => {
		const topography = new Uint8Array(COUNT).fill(CLASSIFICATION.topoMarsh)
		const open = marshRegions({ ...ring(), topography })
		const wooded = marshRegions({
			...ring(),
			topography,
			pastaClimate: new Uint8Array(COUNT).fill(FOREST),
		})
		expect(open.size).toBeGreaterThan(0.6 * COUNT)
		expect(open.size).toBeLessThan(0.8 * COUNT)
		expect(wooded.size).toBeGreaterThan(0.3 * COUNT)
		expect(wooded.size).toBeLessThan(0.5 * COUNT)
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
		expect(marshOf("floodplain")).toBeGreaterThan(0.6 * COUNT)
		expect(marshOf("peatBog")).toBe(0)
	})

	it("reads Earth's wetlands from the observed topography", () => {
		const eu5Topography = new Int16Array(COUNT).fill(
			EU5_TOPOGRAPHY_CATEGORIES.indexOf("flatland"),
		)
		eu5Topography.fill(EU5_TOPOGRAPHY_CATEGORIES.indexOf("wetlands"), 100, 200)
		const marsh = [...marshRegions({ ...ring(), eu5Topography })]
		expect(marsh.length).toBeGreaterThan(50)
		expect(marsh.every((region) => region >= 100 && region < 200)).toBe(true)
	})

	it("keeps large marsh patches away from the edge of the wetland", () => {
		const topography = new Uint8Array(COUNT)
		topography.fill(CLASSIFICATION.topoMarsh, 100, 200)
		const marsh = build({ ...ring(), topography }).filter(
			({ kind }) => kind === "marsh",
		)
		const large = marsh.filter(({ group }) => group === "grove")
		expect(large.length).toBeGreaterThan(0)
		expect(large.every(({ region }) => region >= 103 && region <= 196)).toBe(
			true,
		)
		expect(
			marsh.every(
				({ region, edgeDistance }) =>
					edgeDistance === Math.min(region - 99, 200 - region, 16) ||
					edgeDistance === Infinity,
			),
		).toBe(true)
	})
})
