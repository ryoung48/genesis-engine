import { expect, it } from "vitest"
import { RELIGION } from "@/model/history/sim/religion"
import type { AssignReligionTypesParams } from "@/model/history/sim/religion/types"

it("forces forager sources and draws other types from the source province tech", () => {
	const inputs: AssignReligionTypesParams = {
		religionFamilies: Int32Array.of(0, 1, 2, 3, 0),
		familySourceProvinces: Int32Array.of(2, 1, 0, 3),
		provincePopulation: Float32Array.of(1_000, 1_000, 1_000, 0),
		agrarianShare: Float32Array.of(0.49, 0.5, 0.5, 0),
		provinceTechLevel: Float32Array.of(7.8, 5, 0.5, 7.8),
		seed: 0,
	}
	const draws = 500
	const animistic = RELIGION.religionTypeNames.indexOf("Animistic")
	let earlySourceAnimistic = 0
	for (let seed = 0; seed < draws; seed++) {
		const [
			earlySourceType,
			industrialSourceType,
			foragerType,
			emptySourceType,
			sisterType,
		] = RELIGION.assignReligionTypes({
			...inputs,
			seed,
		})
		if (earlySourceType === animistic) earlySourceAnimistic++
		expect(industrialSourceType).not.toBe(animistic)
		expect(foragerType).toBe(animistic)
		expect(emptySourceType).not.toBe(animistic)
		expect(sisterType).toBe(earlySourceType)
	}
	expect(earlySourceAnimistic / draws).toBeGreaterThan(0.5)
	expect(earlySourceAnimistic / draws).toBeLessThan(0.7)
})

const DRAW_STEPS = 10_000

function drawShares(techLevel: number): number[] {
	const counts = new Array<number>(RELIGION.religionTypeNames.length).fill(0)
	for (let step = 0; step < DRAW_STEPS; step++)
		counts[RELIGION.drawType({ techLevel, unit: (step + 0.5) / DRAW_STEPS })]++
	return counts.map((count) => count / DRAW_STEPS)
}

it.each([
	{ techLevel: 0.5, expected: [0.6, 0.34, 0.01, 0.04, 0.01] },
	{ techLevel: 2, expected: [0.14, 0.52, 0.04, 0.23, 0.07] },
	{ techLevel: 5, expected: [0, 0.17, 0.03, 0.46, 0.34] },
	{ techLevel: 7.8, expected: [0, 0.08, 0.02, 0.45, 0.45] },
])("draws source types from the approved odds at tech level $techLevel", ({
	techLevel,
	expected,
}) => {
	drawShares(techLevel).forEach((share, type) =>
		expect(share).toBeCloseTo(expected[type], 2),
	)
})

it("interpolates between rows, never draws Animistic from tech level 5, and treats a missing level as the earliest row", () => {
	const animistic = RELIGION.religionTypeNames.indexOf("Animistic")
	const between = drawShares(2.5)[animistic]
	expect(between).toBeLessThan(drawShares(2)[animistic])
	expect(between).toBeGreaterThan(drawShares(3)[animistic])
	for (const techLevel of [5, 6, 7.8])
		expect(drawShares(techLevel)[animistic]).toBe(0)
	expect(drawShares(Number.NaN)).toEqual(drawShares(0.5))
})

it("makes the draw depend on the source's own level and the roll only", () => {
	for (let step = 0; step < 100; step++) {
		const unit = (step + 0.5) / 100
		expect(RELIGION.drawType({ techLevel: 3, unit })).toBe(
			RELIGION.drawType({ techLevel: 3, unit }),
		)
	}
	expect(drawShares(1)).not.toEqual(drawShares(6))
})
