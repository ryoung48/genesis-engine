import { expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"
import { lonLatToUnitXyz } from "@/ui/genesis/renderer/settlement-overlay"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type { RoadNetwork } from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import { WAYMARKS } from "@/ui/genesis/renderer/settlement-sprawl/waymarks"
import { WAYMARK_SCENES } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes"
import type {
	Waymark,
	WaymarkTheme,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"

const HOUSE = 0.0012
const mesh = MESH.buildSphereMesh({
	n: 60_000,
	jitter: 0.5,
	rng: RNG.createRng({ seed: 1 }),
})
const apart = (a: Vec3, b: Vec3) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** Near the silver mines of Potosi. */
const towns = [
	[-64.8, -19.2],
	[-60.8, -19.2],
].map(([lon, lat], id) => ({
	at: lonLatToUnitXyz(lon, lat) as Vec3,
	population: 20_000,
	id,
}))
const [from, to] = towns.map(({ at }) => at)
const road = {
	id: 0,
	major: true,
	points: Array.from({ length: 84 }, (_, k): Vec3 => {
		const share = k / 83
		return VEC3.unit([
			from[0] + share * (to[0] - from[0]),
			from[1] + share * (to[1] - from[1]),
			from[2] + share * (to[2] - from[2]),
		])
	}),
}
const roads: RoadNetwork = {
	roads: [road],
	near: () => [],
	stretches: new Map(),
}
const ground = {
	world: {
		mesh,
		isLand: new Uint8Array(mesh.numRegions).fill(1),
		elevation: new Float32Array(mesh.numRegions),
		topography: new Uint8Array(mesh.numRegions).fill(CLASSIFICATION.topoHill),
		pastaClimate: new Uint8Array(mesh.numRegions).fill(
			PASTA.pastaLabels.indexOf("CDa"),
		),
	},
	rivers: null,
	network: null,
} as unknown as SprawlGround
const found = [...WAYMARKS.find({ ground, towns, roads }).values()].flat()
const themed = (theme: WaymarkTheme) =>
	found.filter((waymark) => waymark.theme === theme)

it("spreads waymarks thinly over the country around towns, and nowhere else", () => {
	expect(new Set(found.map(({ theme }) => theme)).size).toBeGreaterThan(4)
	for (const waymark of found) {
		expect(
			Math.min(...towns.map(({ at }) => apart(at, waymark.at))),
		).toBeLessThan(0.12)
		for (const other of found)
			if (other !== waymark)
				expect(apart(other.at, waymark.at)).toBeGreaterThan(5 * HOUSE)
	}
	expect(themed("mine").length).toBeGreaterThan(0)
})

it("puts inns on the open road between towns", () => {
	expect(themed("inn").length).toBeGreaterThan(0)
	for (const { at } of themed("inn")) {
		expect(road.points).toContain(at)
		for (const town of towns)
			expect(apart(town.at, at)).toBeGreaterThan(3 * HOUSE)
	}
})

it("hides villages away from the roads", () => {
	expect(themed("village").length).toBeGreaterThan(0)
	for (const { at } of themed("village"))
		for (const point of road.points)
			expect(apart(point, at)).toBeGreaterThan(5 * HOUSE)
})

const at: Vec3 = [1, 0, 0]
const pole: Vec3 = [0, 0, 1]
const settle = (
	waymark: Pick<Waymark, "theme" | "at"> & Partial<Waymark>,
	dry = true,
) =>
	WAYMARKS.settle({
		waymark: { town: 0, seed: 5, ...waymark },
		pole,
		stretch: 1,
		style: "gabled",
		ground: {
			dry,
			heightAt: ([, y]) => (dry || y > 0.001 ? 0 : null),
		},
		roads: [
			{
				id: 0,
				first: 0,
				points: Array.from(
					{ length: 21 },
					(_, k): Vec3 => VEC3.unit([1, (k - 10) * HOUSE, 0]),
				),
			},
		],
		towns: [
			SPRAWL_LAYOUT.layout({
				town: {
					at,
					pole,
					stretch: 1,
					population: 20_000,
					isCapital: false,
					walled: true,
					seed: 4,
					style: "gabled",
					wonder: null,
					famed: null,
				},
				ground: { dry: true, heightAt: () => 0 },
				roads: [],
			}),
		],
	})

it("keeps waymarks off water, roads and towns, or leaves them out", () => {
	expect(settle({ theme: "monastery", at })).toBeNull()
	const far = VEC3.unit([1, 0, 40 * HOUSE])
	const monasteries = Array.from({ length: 20 }, (_, seed) =>
		settle({ theme: "monastery", at: far, seed }),
	)
	for (const monastery of monasteries)
		expect(monastery?.houses.length).toBeGreaterThan(2)
	// One of the layouts stands within walls.
	expect(monasteries.some((built) => (built?.ways.length ?? 0) > 4)).toBe(true)
	expect(monasteries.some((built) => built?.ways.length === 0)).toBe(true)
	expect(settle({ theme: "fishery", at: far })).toBeNull()
	const fishery = settle({ theme: "fishery", at: far }, false)
	const boats = fishery?.houses.filter(({ kind }) => kind === "skiff") ?? []
	expect(boats.length).toBeGreaterThan(0)
	for (const boat of boats) expect(boat.at[1]).toBeLessThan(0.001)
	expect(fishery?.ways.some(({ kind }) => kind === "jetty")).toBe(true)
	const shore = settle({ theme: "watchtower", at: far }, false)
	expect(shore).not.toBeNull()
	for (const house of shore?.houses ?? [])
		expect(house.at[1]).toBeGreaterThan(0.001)
})

it("strands wrecks in the water beside a coast, and nowhere inland", () => {
	expect(themed("shipwreck").length).toBe(0)
	expect(settle({ theme: "shipwreck", at })).toBeNull()
	const coast = VEC3.unit([1, 0, 40 * HOUSE])
	const wreck = settle({ theme: "shipwreck", at: coast }, false)
	expect(wreck?.houses.length).toBeGreaterThan(1)
	expect(wreck?.ways.length).toBe(0)
	for (const house of wreck?.houses ?? [])
		expect(house.at[1]).toBeLessThan(0.001)
})

it("lays out each kind of waymark in several ways, all within their room", () => {
	const themes: WaymarkTheme[] = [
		"inn",
		"mine",
		"castle",
		"monastery",
		"watchtower",
		"quarry",
		"mounds",
		"stones",
		"fishery",
		"loggers",
		"village",
		"ruins",
		"deserted",
		"shipwreck",
	]
	for (const theme of themes)
		for (const style of [
			"gabled",
			"domed",
			"tibetan",
			"norse",
			"arctic",
		] as const) {
			const scenes = WAYMARK_SCENES.choices({ theme, style })
			expect(scenes.length).toBeGreaterThan(1)
			for (const { props, width, height } of scenes)
				for (const { foot } of props) {
					expect(Math.abs(foot[0])).toBeLessThan(width / 2)
					expect(foot[1]).toBeLessThan(height)
				}
			const picked = Array.from({ length: scenes.length }, (_, k) => {
				let turn = 0
				const share = (k + 0.5) / scenes.length
				return WAYMARK_SCENES.of({
					theme,
					style,
					roll: () => (turn++ ? 0 : share),
				})
			})
			expect(picked).toEqual(scenes)
		}
})
