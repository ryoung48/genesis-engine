import { expect, it, vi } from "vitest"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { SIEGE } from "@/model/history/sim/engine/events/siege"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { JOURNAL } from "@/model/history/sim/engine/journal"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { ARMY_STRENGTH } from "@/model/history/sim/engine/military/strength"
import { STATE } from "@/model/history/sim/engine/state"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { SIM_RECORD } from "@/model/history/sim/record"
import { TRANSLATOR } from "@/model/history/sim/record/translator"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { HISTORY_RUN } from "@/test/history-run"

it("translates every siege snapshot and synchronizes coalition changes at siege events", () => {
	const { engine, generated } = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 30000,
	})
	const world = generated as unknown as SerializedGenesisWorld
	const recordState = SIM_RECORD.buildProceduralState({
		world,
		startTimeMs: engine.time,
	})
	const translator = SIM_RECORD.createTranslator({ state: recordState, world })
	SIM_RECORD.appendJournal({ translator, transactions: engine.journal })
	const war = [...engine.activeWarIds]
		.map((id) => engine.wars[id])
		.find((candidate) =>
			[candidate.attacker, candidate.defender].every(
				(lead) => engine.warsByMember.get(lead)?.length === 1,
			),
		)!
	const ally = [...translator.identityByRoot.keys()].find(
		(nation) =>
			nation !== war.attacker &&
			nation !== war.defender &&
			STATE.isSovereign({ state: engine, p: nation }) &&
			!engine.warsByMember.has(nation) &&
			STATE.getRelation({ state: engine, a: war.attacker, b: nation }) ===
				STATE.rel.NONE,
	)!
	const record = recordState.record.events.wars[war.idx]
	let called: number[] = []
	vi.spyOn(STATE, "getWarAllies").mockImplementation(({ nation }) =>
		nation === war.attacker ? called : [],
	)
	COALITION.refresh({ state: engine, war })
	expect(war.participants).toEqual({
		[war.attacker]: "attacker",
		[war.defender]: "defender",
	})
	const quality = (nation: number) =>
		RECRUITMENT.force({ state: engine, nation, soldiers: 1 })
	const allied = RECRUITMENT.realmTargets({ state: engine, nation: ally }).army
	engine.armyCurrent[ally] = allied
	engine.treasuryCurrent[ally] = 1e9
	const garrison = (2 * allied * quality(ally)) / quality(war.defender)
	engine.armyCurrent[war.defender] = 2 * garrison
	engine.popUrbanCurrent[war.defender] =
		(2 * garrison) /
		RECRUITMENT.realmTargets({ state: engine, nation: war.defender })
			.levyEligibility
	ECONOMY.invalidate({ state: engine, p: war.defender })
	const militia = 0.1 * engine.popUrbanCurrent[war.defender]
	const militiaForce =
		ARMY_STRENGTH.of({ soldiers: militia, share: 0 }) *
		TECH_EFFECTS.battleQuality({
			techLevel: ECONOMY.realmTechLevel({ state: engine, p: war.defender }),
		})
	engine.armyCurrent[war.attacker] =
		(2.2 * (garrison * quality(war.defender) + militiaForce)) /
		quality(war.attacker)
	engine.provinceTopography[war.defender] = 0
	engine.provinceVegetation[war.defender] = 3
	vi.spyOn(MILITARY, "clash").mockReturnValue({
		attackerWon: true,
		outcome: "inconclusive",
		initialOutcome: "inconclusive",
		preBattleWinProbability: 0.5,
		powerShare: 0.5,
		attackerLosses: 1,
		defenderLosses: 1,
		loserShortfall: 0,
	})
	vi.spyOn(CONQUEST, "apply").mockReturnValue(undefined)
	vi.spyOn(TECH_EFFECTS, "siegeEdge").mockReturnValue(0)
	const siege = SIEGE.prepare({
		state: engine,
		war,
		attacker: war.attacker,
		province: war.defender,
		embark: -1,
		landing: -1,
	})!
	let cursor = engine.events.length
	SIEGE.begin({ state: engine, war, siege })
	JOURNAL.flush({
		state: engine,
		noteCursor: cursor,
		census: false,
		initial: false,
	})
	SIM_RECORD.appendJournal({
		translator,
		transactions: [engine.journal.at(-1)!],
	})
	expect(record.sieges.at(-1)).toMatchObject({
		outcome: null,
		endTimeMs: null,
		endContributions: null,
		phases: null,
		reason: null,
	})
	expect(siege.garrison).toEqual({ [war.defender]: garrison })
	expect(siege.militia).toBeCloseTo(militia)
	expect(record.sieges.at(-1)).toMatchObject({
		garrisonMilitia: siege.militia,
		fieldTroops: engine.events.findLast((note) => note.tag === "siege started")
			?.data.fieldTroops,
	})
	expect(record.sieges.at(-1)?.fieldTroops).toBeCloseTo(garrison)
	siege.breaches = 2
	called = [ally]
	engine.time += 30 * 86400000
	const rng = HISTORY_RNG.createHistoryRng(2025)
	let i = 0
	const values = [0.99, 0.5, 0, 0, 0.99]
	rng.random = () => values[i++] ?? 0.99
	cursor = engine.events.length
	SIEGE.tick({ state: engine, warIdx: war.idx, rng })
	expect(war.participants[ally]).toBe("attacker")
	expect(war.entry[ally]).toBe(allied)
	expect(engine.warsByMember.get(ally)).toEqual([war.idx])
	const notes = engine.events
		.slice(cursor)
		.filter((note) => note.tag === "siege beat")
	expect(notes.map((note) => note.data.beat)).toEqual([
		"breach",
		"sortie",
		"assault",
	])
	JOURNAL.flush({
		state: engine,
		noteCursor: cursor,
		census: false,
		initial: false,
	})
	SIM_RECORD.appendJournal({
		translator,
		transactions: [engine.journal.at(-1)!],
	})
	const recorded = record.sieges.at(-1)!
	expect(recorded.beats).toHaveLength(3)
	const allyId = translator.identityByRoot.get(ally)!
	expect(
		record.events.findLast(
			(event) => event.nationId === allyId && event.kind === "warStart",
		)?.timeMs,
	).toBe(TRANSLATOR.recordTime(engine.time))
	recorded.beats.forEach((beat, index) => {
		const data = notes[index].data
		expect(beat.contributions.map((m) => m.troops)).toEqual(data.deployedTroops)
		expect(beat.contributions.map((m) => m.countryId)).toEqual(
			(data.deployedNations as number[]).map((nation) =>
				translator.identityByRoot.get(nation),
			),
		)
	})
	const totals = recorded.beats.map((beat) =>
		beat.contributions.reduce((sum, m) => sum + m.troops, 0),
	)
	expect(totals[1]).toBeLessThan(totals[0])
	expect(totals[2]).toBeLessThan(totals[1])
	expect(recorded.outcome).toBeNull()
	engine.time += 30 * 86400000
	called = []
	cursor = engine.events.length
	rng.random = () => 0
	SIEGE.tick({ state: engine, warIdx: war.idx, rng })
	expect(war.participants[ally]).toBeUndefined()
	expect(engine.warsByMember.has(ally)).toBe(false)
	JOURNAL.flush({
		state: engine,
		noteCursor: cursor,
		census: false,
		initial: false,
	})
	SIM_RECORD.appendJournal({
		translator,
		transactions: [engine.journal.at(-1)!],
	})
	expect(recorded).toMatchObject({
		outcome: "betrayed",
		reason: null,
		phases: 2,
		endTimeMs: TRANSLATOR.recordTime(engine.time),
	})
	expect(
		record.events.findLast(
			(event) => event.nationId === allyId && event.kind === "warEnd",
		)?.timeMs,
	).toBe(TRANSLATOR.recordTime(engine.time))
	expect(recorded.endContributions?.map((m) => m.troops)).toEqual(
		engine.events.findLast((note) => note.tag === "siege ended")?.data
			.deployedTroops,
	)
	vi.restoreAllMocks()
}, 120000)
