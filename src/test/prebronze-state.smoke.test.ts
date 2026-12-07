import { expect, it } from "vitest"
import { DISTRIBUTION_TARGETS } from "@/model/history/sim/nations/calibration"
import { DISTRIBUTION_PROJECTION } from "@/model/history/sim/nations/calibration/projection"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { HISTORY_RUN } from "@/test/history-run"

it("favors small territories in the early-state profile", () => {
	const early = DISTRIBUTION_TARGETS.profile({ year: -3000 })
	expect(early.shares).toEqual([0.8, 0.1, 0.05, 0.02, 0.03, 0, 0])
	expect(early.means.slice(0, 4)).toEqual([1, 2.5, 6, 12])
	const ancient = DISTRIBUTION_TARGETS.profile({ year: 2 })
	expect(ancient.shares[0]).toBeCloseTo(58 / 385, 10)
})

it("allows an Egypt-sized territory in a Bronze Age projection", () => {
	const profile = DISTRIBUTION_TARGETS.profile({ year: -2760 })
	const projection = DISTRIBUTION_PROJECTION.projectComponent({
		capacity: 57,
		profile,
	})
	expect(Math.max(...projection.sizes)).toBeGreaterThanOrEqual(25)
})

it("initializes history when the settled world has no states", () => {
	const { generated, engine } = HISTORY_RUN.build({
		seed: 1311714991,
		leaderLevel: 0.84,
		numPoints: 20000,
		generate: ({ params }) =>
			GENERATE_WORLD.generateGenesisWorld({
				params: { ...params, targetTechLevel: 0.842 },
			}),
	})
	expect(generated.nations?.count).toBe(0)
	expect(engine.stateless.some((value) => value === 1)).toBe(true)
}, 120000)
