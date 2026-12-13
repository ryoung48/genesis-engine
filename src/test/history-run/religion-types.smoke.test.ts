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
