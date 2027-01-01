import { expect, it } from "vitest"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type {
	TownLayout,
	TownSite,
	WayKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_ROADS } from "@/ui/genesis/renderer/settlement-sprawl/roads"
import type { PaveParams } from "@/ui/genesis/renderer/settlement-sprawl/roads/types"

const town: TownSite = {
	at: [1, 0, 0] as Vec3,
	pole: [0, 0, 1] as Vec3,
	stretch: 1,
	population: 20_000,
	isCapital: true,
	walled: false,
	style: "gabled",
	wonder: null,
	seed: 4,
}
const land = { dry: true, heightAt: () => 0 }
const SHORE = 0.001
const sea = {
	dry: false,
	heightAt: (at: Vec3) => (at[1] > SHORE ? null : 0),
}
const river = {
	dry: false,
	heightAt: (at: Vec3) => (at[1] > SHORE && at[1] < SHORE + 0.0008 ? null : 0),
}
/** A road that runs due east through the town. */
const east = {
	id: 7,
	first: 0,
	major: false,
	points: Array.from(
		{ length: 81 },
		(_, k): Vec3 => VEC3.unit([1, (k - 40) * 0.0008, 0]),
	),
}
const ways = (laid: TownLayout, ...kinds: WayKind[]) =>
	laid.ways.filter(({ kind }) => kinds.includes(kind))

it("spreads more houses for more people, the same way each time", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: land, roads: [] })
	expect(houses).toEqual(
		SPRAWL_LAYOUT.layout({ town, ground: land, roads: [] }).houses,
	)
	expect(houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	expect(houses.some(({ outlying }) => outlying)).toBe(true)
	const city = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 500_000 },
		ground: land,
		roads: [],
	})
	expect(city.houses.length).toBeGreaterThan(houses.length)
})

it("builds no house where none can stand", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: sea, roads: [] })
	expect(houses.length).toBeGreaterThan(0)
	for (const { at, kind } of houses)
		if (!["ship", "skiff", "lighthouse"].includes(kind))
			expect(at[1]).toBeLessThanOrEqual(SHORE)
})

it("walls larger towns and lesser capitals, until walls go out of use", () => {
	const walled = (population: number, isCapital: boolean, techLevel = 3) =>
		SPRAWL_LAYOUT.isWalled({ population, isCapital, techLevel })
	expect(walled(8_000, false)).toBe(false)
	expect(walled(8_000, true)).toBe(true)
	expect(walled(20_000, false)).toBe(true)
	expect(walled(20_000, false, 6)).toBe(false)
})

it("closes the wall of an inland town, with streets in from its gates", () => {
	const laid = SPRAWL_LAYOUT.layout({
		town: { ...town, walled: true },
		ground: land,
		roads: [],
	})
	const wall = ways(laid, "wall", "farWall")
	expect(wall.length).toBeGreaterThanOrEqual(6)
	expect(wall.at(-1)?.to.at).toEqual(wall[0].from.at)
	expect(laid.houses.some(({ kind }) => kind === "gate")).toBe(true)
	expect(ways(laid, "street").length).toBeGreaterThan(0)
	expect(ways(laid, "quay", "pier", "bridge")).toHaveLength(0)
})

it("opens a port to the sea, and bridges a river", () => {
	const walled = { ...town, walled: true }
	const port = SPRAWL_LAYOUT.layout({ town: walled, ground: sea, roads: [] })
	expect(ways(port, "wall", "farWall").length).toBeGreaterThan(0)
	expect(ways(port, "pier").length).toBeGreaterThan(0)
	expect(ways(port, "bridge")).toHaveLength(0)
	const crossing = SPRAWL_LAYOUT.layout({
		town: walled,
		ground: river,
		roads: [east],
	})
	expect(ways(crossing, "bridge")).toHaveLength(1)
	expect(ways(crossing, "pier")).toHaveLength(0)
})

it("leads a passing road in and out through the gates, and keeps the houses close but not packed", () => {
	const laid = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 120_000, walled: true },
		ground: land,
		roads: [east],
	})
	expect(laid.roadEnds.map(({ id, out }) => [id, out]).sort()).toEqual([
		[7, -1],
		[7, 1],
	])
	const gates = laid.houses.filter(
		({ kind }) => kind === "gate" || kind === "spire",
	)
	for (const { spot } of laid.roadEnds)
		expect(
			Math.min(
				...gates.map(({ at }) =>
					Math.hypot(
						at[0] - spot.at[0],
						at[1] - spot.at[1],
						at[2] - spot.at[2],
					),
				),
			),
		).toBeLessThan(0.0005)
	// The wall of the older town stands inside the ring of the new one.
	expect(ways(laid, "wall", "farWall").length).toBeGreaterThan(16)
	const inside = laid.houses.filter(({ outlying }) => !outlying)
	const area = Math.PI * 0.78 * (laid.reach / 0.0012) ** 2
	expect(inside.length / area).toBeGreaterThan(0.9)
	expect(inside.length / area).toBeLessThan(1.3)
	expect(laid.covers({ at: laid.heart.at, margin: 0 })).toBe(true)
	expect(laid.covers({ at: east.points[0], margin: 0 })).toBe(false)
})

it("keeps houses from being hidden behind a castle", () => {
	const { houses } = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 120_000, isCapital: true, walled: true },
		ground: land,
		roads: [east],
	})
	const keep = houses.find(({ kind }) => kind === "keep")
	if (!keep) throw new Error("no keep")
	const homes = houses.filter(({ kind }) =>
		["gable", "gableLeft", "long", "tall", "terrace"].includes(kind),
	)
	const hidden = homes.filter(({ at }) => {
		const across = Math.abs(at[1] - keep.at[1]) / 0.0012
		const up = (at[2] - keep.at[2]) / 0.0012
		return across < 0.5 * keep.size && up > -0.3 && up < 0.5 * keep.size
	})
	expect(hidden).toHaveLength(0)
})

it("paves a road up to the towns on it, and shares bridges", () => {
	const wet = new Set([20, 21].map((k) => east.points[k]))
	const params: PaveParams = {
		stretch: { road: east, from: 0, to: 40 },
		ends: [
			{
				id: 7,
				along: 30,
				out: -1,
				spot: { at: east.points[31], elevation: 0 },
			},
		],
		heightAt: (at: Vec3) => (wet.has(at) ? null : 0),
		covered: () => false,
		bridges: [],
	}
	const first = SPRAWL_ROADS.pave(params)
	expect(first.filter(({ kind }) => kind === "bridge")).toHaveLength(1)
	expect(first.some(({ from }) => from.at === east.points[35])).toBe(false)
	const second = SPRAWL_ROADS.pave(params)
	expect(second.filter(({ kind }) => kind === "bridge")).toHaveLength(0)
	expect(second).toHaveLength(first.length + 1)
})
