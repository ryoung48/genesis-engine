import { expect, it } from "vitest"
import { HISTORY } from "@/model/history/record"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { SIM_ENGINE } from "@/model/history/sim/engine/simulation"
import { STATE } from "@/model/history/sim/engine/state"
import { SIM_RECORD } from "@/model/history/sim/record"
import { FRAME } from "@/model/history/world-frame"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { HISTORY_RUN } from "@/test/history-run"

it("preserves army size, professional share and maintenance at historical census dates", () => {
	const { generated, engine } = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 10000,
	})
	const world = generated as unknown as SerializedGenesisWorld
	const recordState = SIM_RECORD.buildProceduralState({
		world,
		startTimeMs: engine.time,
	})
	const translator = SIM_RECORD.createTranslator({ state: recordState, world })
	SIM_ENGINE.simulateUntil({
		state: engine,
		targetTimeMs: engine.time + STATE.deltaYear(2),
		rng: HISTORY_RNG.createHistoryRng(15063990),
		validate: false,
	})
	SIM_RECORD.appendJournal({ translator, transactions: engine.journal })
	for (const census of recordState.record.events.censuses) {
		const frame = HISTORY.frameAt({ state: recordState, timeMs: census.timeMs })
		const source = census.economy
		expect(frame.economy).toBe(source)
		for (let index = 0; index < source.nations.length; index++) {
			const economy = FRAME.nationEconomy({
				frame,
				nationId: source.nations[index],
			})
			if (!economy) throw new Error("Missing historical army economy")
			expect(economy.army).toBe(source.army[index])
			expect(economy.professionalShare).toBe(source.professionalShare[index])
			expect(economy.army).toBeGreaterThanOrEqual(0)
			expect(economy.professionalShare).toBeGreaterThanOrEqual(0)
			expect(economy.professionalShare).toBeLessThanOrEqual(1)
			expect(economy.budget).toBe(source.budgets[index])
			if (economy.budget) {
				expect(economy.budget.armyExpenses).toBeLessThanOrEqual(0)
				expect(economy.budget.navalExpenses).toBeLessThanOrEqual(0)
			}
		}
	}
}, 120000)
