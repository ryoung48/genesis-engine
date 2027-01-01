import { expect, it } from "vitest"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"

const town = {
	at: [1, 0, 0] as [number, number, number],
	population: 20_000,
	isCapital: true,
	walled: false,
	seed: 4,
}
const land = () => 0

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

it("builds nothing where no house can stand", () => {
	const { houses } = SPRAWL_LAYOUT.layout({
		town,
		ground: (at) => (at[1] > 0 ? null : 0),
	})
	expect(houses.length).toBeGreaterThan(0)
	expect(houses.every(({ at }) => at[1] <= 0)).toBe(true)
})

it("walls larger towns and lesser capitals, until walls go out of use", () => {
	const walled = (population: number, isCapital: boolean, techLevel = 3) =>
		SPRAWL_LAYOUT.isWalled({ population, isCapital, techLevel })
	expect(walled(8_000, false)).toBe(false)
	expect(walled(8_000, true)).toBe(true)
	expect(walled(20_000, false)).toBe(true)
	expect(walled(20_000, false, 6)).toBe(false)
})

it("rings a walled town, leaving the side on water open", () => {
	const ring = SPRAWL_LAYOUT.layout({
		town: { ...town, walled: true },
		ground: land,
	})
	expect(ring.walls.length).toBeGreaterThanOrEqual(7)
	expect(ring.houses.some(({ kind }) => kind === "gate")).toBe(true)
	const port = SPRAWL_LAYOUT.layout({
		town: { ...town, walled: true },
		ground: (at) => (at[1] > 0.0005 ? null : 0),
	})
	expect(port.walls.length).toBeLessThan(ring.walls.length)
	expect(port.walls.length).toBeGreaterThan(0)
})
