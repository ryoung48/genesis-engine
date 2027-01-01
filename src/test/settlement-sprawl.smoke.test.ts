import { expect, it } from "vitest"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"

const town = {
	at: [1, 0, 0] as [number, number, number],
	population: 20_000,
	isCapital: true,
	seed: 4,
}
const land = () => 0

it("spreads more houses for more people, the same way each time", () => {
	const houses = SPRAWL_LAYOUT.houses({ town, ground: land })
	expect(houses).toEqual(SPRAWL_LAYOUT.houses({ town, ground: land }))
	expect(houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	expect(houses.some(({ outlying }) => outlying)).toBe(true)
	const city = SPRAWL_LAYOUT.houses({
		town: { ...town, population: 500_000 },
		ground: land,
	})
	expect(city.length).toBeGreaterThan(houses.length)
})

it("builds nothing where no house can stand", () => {
	const houses = SPRAWL_LAYOUT.houses({
		town,
		ground: (at) => (at[1] > 0 ? null : 0),
	})
	expect(houses.length).toBeGreaterThan(0)
	expect(houses.every(({ at }) => at[1] <= 0)).toBe(true)
})
