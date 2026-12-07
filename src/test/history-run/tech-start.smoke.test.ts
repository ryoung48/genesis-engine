import { expect, it } from "vitest"
import { HISTORY_RUN } from "@/test/history-run"

const SEED = 14963991
const POINTS = 30_000

it("starts at the generated tech levels with the leader at the target", () => {
	const { engine } = HISTORY_RUN.createEngine({
		seed: SEED,
		era: "lateMedieval",
		numPoints: POINTS,
	})
	let lowest = Number.POSITIVE_INFINITY
	let highest = Number.NEGATIVE_INFINITY
	for (let p = 0; p < engine.P; p++) {
		if (engine.desolate[p]) continue
		lowest = Math.min(lowest, engine.techLevelCurrent[p])
		highest = Math.max(highest, engine.techLevelCurrent[p])
	}
	expect(highest).toBeGreaterThan(lowest)
	expect(highest).toBeLessThanOrEqual(engine.startLeader + 1e-3)
	expect(highest).toBeGreaterThan(engine.startLeader - 1)
})

it("is deterministic", () => {
	const params = {
		seed: SEED,
		era: "lateMedieval",
		numPoints: POINTS,
	} as const
	const first = HISTORY_RUN.createEngine(params).engine
	const second = HISTORY_RUN.createEngine(params).engine
	expect(second.techLevelCurrent).toEqual(first.techLevelCurrent)
})
