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
		scale: sites.scale[i],
	}))
}

const marshRegions = (world: TerrainIconWorld) =>
	new Set(
		build(world)
			.filter(({ kind }) => kind === "marsh")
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

	it("reads Earth's wetlands from the observed topography", () => {
		const eu5Topography = new Int16Array(COUNT).fill(
			EU5_TOPOGRAPHY_CATEGORIES.indexOf("flatland"),
		)
		eu5Topography[7] = EU5_TOPOGRAPHY_CATEGORIES.indexOf("wetlands")
		expect([...marshRegions({ ...ring(), eu5Topography })]).toEqual([7])
	})

	it("draws more and larger hills beside the mountains", () => {
		const topography = new Uint8Array(COUNT).fill(CLASSIFICATION.topoHill)
		for (let r = 0; r < COUNT / 2; r += 5)
			topography[r] = CLASSIFICATION.topoMountain
		const hills = build({ ...ring(), topography }).filter(
			({ kind }) => kind === "hill",
		)
		const near = hills.filter(({ region }) => region < COUNT / 2)
		const far = hills.filter(({ region }) => region > COUNT / 2 + 20)
		const mean = (list: typeof hills) =>
			list.reduce((sum, { scale }) => sum + scale, 0) / list.length
		expect(near.length).toBeGreaterThan(1.5 * far.length)
		expect(mean(near)).toBeGreaterThan(mean(far) + 0.1)
	})
})
