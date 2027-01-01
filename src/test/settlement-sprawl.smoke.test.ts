import { expect, it } from "vitest"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type {
	TownLayout,
	WayKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const town = {
	at: [1, 0, 0] as Vec3,
	pole: [0, 0, 1] as Vec3,
	stretch: 1,
	population: 20_000,
	isCapital: true,
	walled: false,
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
const ways = (laid: TownLayout, ...kinds: WayKind[]) =>
	laid.ways.filter(({ kind }) => kinds.includes(kind))

it("spreads more houses for more people, the same way each time", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: land })
	expect(houses).toEqual(SPRAWL_LAYOUT.layout({ town, ground: land }).houses)
	expect(houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	expect(houses.some(({ outlying }) => outlying)).toBe(true)
	const city = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 500_000 },
		ground: land,
	})
	expect(city.houses.length).toBeGreaterThan(houses.length)
})

it("builds no house where none can stand", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: sea })
	expect(houses.length).toBeGreaterThan(0)
	for (const { at, kind } of houses)
		if (kind !== "boat" && kind !== "turret")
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
	const port = SPRAWL_LAYOUT.layout({ town: walled, ground: sea })
	expect(ways(port, "wall", "farWall").length).toBeGreaterThan(0)
	expect(ways(port, "pier").length).toBeGreaterThan(0)
	expect(ways(port, "bridge")).toHaveLength(0)
	const crossing = SPRAWL_LAYOUT.layout({ town: walled, ground: river })
	expect(ways(crossing, "bridge")).toHaveLength(1)
	expect(ways(crossing, "pier")).toHaveLength(0)
})
