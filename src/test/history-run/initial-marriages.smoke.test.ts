import { expect, it, vi } from "vitest"
import { STATE } from "@/model/history/sim/engine/state"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { HISTORY_RUN } from "@/test/history-run"

it("starts with marriage ties and unions retaining each senior's ruler", () => {
	let startingRulers = new Int32Array()
	const seedUnions = STATE.seedUnions
	const seeding = vi.spyOn(STATE, "seedUnions").mockImplementation((params) => {
		startingRulers = params.state.leaderRuntime.rulerId.slice()
		seedUnions(params)
	})
	const { engine } = HISTORY_RUN.createEngine({
		seed: 14963991,
		era: "lateMedieval",
		numPoints: 60000,
	})
	seeding.mockRestore()
	expect(engine.marriageTies.size).toBeGreaterThan(0)
	expect(
		engine.events.filter((note) => note.tag === "marriage alliance").length,
	).toBe(engine.marriageTies.size)
	const unions = engine.events.filter(
		(note) => note.tag === "personal union formed",
	)
	expect(unions.length).toBeGreaterThan(0)
	const nested = Array.from({ length: engine.P }, (_, p) => p).filter(
		(p) =>
			STATE.isSovereign({ state: engine, p }) &&
			STATE.getRulerRelation({ state: engine, nation: p }) &&
			STATE.hasSubjects({ state: engine, nation: p }),
	)
	expect(nested).toEqual([])
	expect(unions.length).toBe(engine.unionGenerations.size)
	for (const note of unions) {
		const senior = note.data.senior as number
		const junior = note.data.junior as number
		expect(STATE.getRulerRelation({ state: engine, nation: junior })).toEqual({
			ruler: senior,
			relation: STATE.rel.PU_SENIOR,
		})
		expect(engine.leaderRuntime.rulerId[senior]).toBe(note.data.ruler)
		expect(note.data.ruler).toBe(startingRulers[senior])
		expect(engine.leaderRuntime.rulerId[junior]).toBe(note.data.ruler)
		expect(
			GOVERNMENT_CATALOG.systemOfIndex(engine.governmentType[senior]),
		).toBe("single_heir")
		expect(
			GOVERNMENT_CATALOG.systemOfIndex(engine.governmentType[junior]),
		).toBe("single_heir")
		const first = unions.find((other) => other.data.senior === senior)
		const overlord = [...engine.relationColumns[senior]].some((other) => {
			const relation = STATE.getRelation({
				state: engine,
				a: senior,
				b: other,
			})
			return relation !== STATE.rel.PU_JUNIOR && STATE.isSubjectLink(relation)
		})
		if (!overlord)
			expect(
				STATE.getNationProvinces({ state: engine, root: senior }).length,
			).toBeGreaterThanOrEqual(
				STATE.getNationProvinces({
					state: engine,
					root: first?.data.junior as number,
				}).length,
			)
		expect(engine.unionGenerations.get(junior)).toBe(1)
	}
}, 120000)
