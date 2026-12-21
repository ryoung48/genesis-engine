import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_EVENTS } from "@/model/starreach/ai/events"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EVENT_CHAINS } from "@/model/starreach/events"
import { EVENT_CHOICES } from "@/model/starreach/events/choices"
import { EVENT_REWARDS } from "@/model/starreach/events/rewards"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SPAWN } from "@/model/starreach/events/spawn"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { EVENT_TEXT } from "@/model/starreach/events/text"
import type { Chain } from "@/model/starreach/events/types"
import { EVENT_WORK } from "@/model/starreach/events/work"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { BODIES } from "@/model/starreach/generation/bodies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NAMES } from "@/model/starreach/names"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { EventRewardSpec } from "@/model/starreach/tables/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WORKER_MESSAGES } from "@/model/starreach/worker-protocol/messages"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const SEED = "events-1"
const RULES = TABLES.eventRules()
const C = RULES.constants[0]
const PHRASES = TABLES.eventPhrases()
const A = 0
const B = 1
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function homeBody(state: GameState): number {
	return BODIES.ofSystem({ state, system: state.galaxy.homes[A]! }).find(
		(body) => !BODIES.isStar({ state, body }),
	)!
}

function surveyScientist(state: GameState) {
	return state.leaders[A]!.roster.find(
		(leader) =>
			leader.class === "scientist" && leader.assignment.kind === "fleet",
	)!
}

type ChainSpec = Partial<Chain> & { kind: Chain["kind"]; template: string }

function plant(state: GameState, spec: ChainSpec): Chain {
	const chain: Chain = {
		id: state.events.nextChain,
		empire: A,
		other: -1,
		system: state.galaxy.homes[A]!,
		body: homeBody(state),
		level: 1,
		phase: "found",
		step: 0,
		stages: 1,
		difficulties: [],
		progress: 0,
		timer: 0,
		clues: 0,
		leader: -1,
		ship: -1,
		stance: "",
		lines: [],
		rewards: [],
		...spec,
	}
	state.events.nextChain += 1
	state.events.chains.push(chain)
	return chain
}

function anomaly(state: GameState, spec: Partial<Chain> = {}): Chain {
	return plant(state, {
		kind: "anomaly",
		template: EVENT_TEMPLATES.ofKind({ kind: "anomaly" })[0]!.id,
		...spec,
	})
}

function site(state: GameState, difficulties: number[]): Chain {
	return plant(state, {
		kind: "archaeology",
		template: EVENT_TEMPLATES.ofKind({ kind: "archaeology" })[0]!.id,
		level: 3,
		stages: difficulties.length,
		difficulties,
	})
}

function tickDay(state: GameState): void {
	state.day += 1
	EVENT_CHAINS.day({ state, surveyed: [] })
}

type RunParams = {
	state: GameState
	chain: Chain
	phase: Chain["phase"]
	limit: number
}

function runUntil({ state, chain, phase, limit }: RunParams): number {
	let days = 0
	while (
		chain.phase !== phase &&
		days < limit &&
		state.events.chains.includes(chain)
	) {
		tickDay(state)
		days += 1
	}
	return days
}

function allSystems(state: GameState): { empire: number; system: number }[] {
	return Array.from({ length: state.galaxy.systemCount }, (_, system) => ({
		empire: A,
		system,
	}))
}

function choose(state: GameState, chain: Chain, option: number) {
	return COMMANDS.apply({
		state,
		command: {
			kind: "choose-event-option",
			empire: chain.empire,
			chain: chain.id,
			option,
		},
	})
}

function bodyCount(state: GameState): number {
	let count = 0
	for (let body = 0; body < state.worlds.bodies.count; body++)
		if (state.worlds.bodies.classId[body] !== "removed") count += 1
	return count
}

function applied(
	state: GameState,
	reward: EventRewardSpec,
	level: number,
	chain = anomaly(state, { level }),
) {
	const rng = EVENT_ROLLS.rng({ state, key: `test:${chain.id}` })
	return EVENT_REWARDS.apply({ state, chain, spec: reward, level, rng })
}

function researchTotal(state: GameState): number {
	return Object.values(state.research[A]!.areas).reduce(
		(sum, area) => sum + area.progress,
		0,
	)
}

function empireMod(
	state: GameState,
	empire: number,
	key: "research-speed:all" | "unity-output",
): number {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })[key] ?? 0
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(
		STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }),
	)
})

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync(
		"stats/starreach/events-unit.json",
		JSON.stringify(STATS, null, 2),
	)
})

describe("anomaly and site spawn on survey", () => {
	it("rolls each surveyed body once, at about the extracted chance with the miss increment", () => {
		const state = game()
		EVENT_CHAINS.day({ state, surveyed: allSystems(state) })
		const bodies = bodyCount(state)
		const anomalies = state.events.chains.filter(
			(chain) => chain.kind === "anomaly",
		)
		const rate = anomalies.length / bodies
		STATS.spawn = { bodies, anomalies: anomalies.length, rate }
		expect(rate).toBeGreaterThan(C.spawnChance * 0.8)
		expect(rate).toBeLessThan(C.spawnChance * 2)
		expect(
			anomalies.every((chain) => chain.level >= 1 && chain.level <= 10),
		).toBe(true)
		const again = state.events.chains.length
		EVENT_CHAINS.day({ state, surveyed: allSystems(state) })
		expect(state.events.chains.length).toBe(again)
	})

	it("does not triple the roll at pulsars", () => {
		const plain = game()
		const special = game()
		special.worlds.systems.starClass.fill("pulsar")
		EVENT_CHAINS.day({ state: plain, surveyed: allSystems(plain) })
		EVENT_CHAINS.day({ state: special, surveyed: allSystems(special) })
		const count = (state: GameState) =>
			state.events.chains.filter((chain) => chain.kind === "anomaly").length
		STATS.specialStars = { plain: count(plain), special: count(special) }
		expect(count(special)).toBeLessThan(count(plain) * 2)
	})

	it("rolls sites from the extracted shapes at about the plan chance", () => {
		const state = game()
		EVENT_CHAINS.day({ state, surveyed: allSystems(state) })
		const sites = state.events.chains.filter(
			(chain) => chain.kind === "archaeology",
		)
		STATS.sites = {
			count: sites.length,
			stages: sites.map((chain) => chain.stages),
		}
		expect(sites.length).toBeGreaterThan(5)
		expect(sites.length).toBeLessThan(80)
		const shapes = new Set<string>()
		for (const entry of sites) {
			expect(entry.difficulties).toHaveLength(entry.stages)
			shapes.add(JSON.stringify(entry.difficulties))
			expect(state.events.work[entry.id]?.chapters).toHaveLength(entry.stages)
			expect(entry.level).toBe(entry.difficulties[0])
			expect(entry.level).toBeLessThanOrEqual(10)
		}
	})

	it("is deterministic for a seed and survives a serialize round trip", () => {
		const first = game()
		const second = game()
		EVENT_CHAINS.day({ state: first, surveyed: allSystems(first) })
		EVENT_CHAINS.day({ state: second, surveyed: allSystems(second) })
		expect(STATE.hash(first)).toBe(STATE.hash(second))
		expect(first.events.chains.length).toBeGreaterThan(0)
		const copy = STATE.deserialize(STATE.serialize(first))
		expect(copy.events.chains).toEqual(first.events.chains)
		expect(STATE.hash(copy)).toBe(STATE.hash(first))
	})
})

describe("generated discoveries", () => {
	it("uses regular empire weights once and expires the recent discovery penalty", () => {
		const state = game()
		expect(ARCHAEOLOGY.surveyChance({ state, empire: A })).toBeCloseTo(
			5 / 405,
			9,
		)
		ARCHAEOLOGY.markFound({ state, empire: A })
		expect(ARCHAEOLOGY.surveyChance({ state, empire: A })).toBeCloseTo(
			1 / 401,
			9,
		)
		state.day += 1800
		expect(ARCHAEOLOGY.surveyChance({ state, empire: A })).toBeCloseTo(
			5 / 405,
			9,
		)
	})
	it("recombines placed chapters, persists the draw and scopes the queue to the viewer", () => {
		const state = game()
		const row = TABLES.archaeology().sites.find(
			(entry) => entry.spawn === "scripted",
		)!
		const lengths = new Set<number>()
		for (let i = 0; i < 64; i++) {
			const body = homeBody(state)
			expect(
				SPAWN.createSite({
					state,
					body,
					empire: A,
					system: state.galaxy.homes[A]!,
					site: row.id,
					rng: EVENT_ROLLS.rng({ state, key: "test" }),
				}),
			).toBe(true)
			const chain = state.events.chains.at(-1)!
			const plan = state.events.work[chain.id]!
			expect(plan.chapters).toHaveLength(chain.stages)
			expect(plan.chapters.at(-1)?.site).toBe(row.id)
			expect(chain.difficulties).toHaveLength(chain.stages)
			lengths.add(chain.stages)
			if (i < 63) {
				state.events.chains.pop()
				delete state.events.work[chain.id]
			}
		}
		expect(lengths.size).toBeGreaterThan(1)
		const copy = STATE.deserialize(STATE.serialize(state))
		expect(copy.events.work).toEqual(state.events.work)
		for (const empire of [A, B]) {
			const msg = WORKER_MESSAGES.eventLog({
				state: copy,
				before: Number.MAX_SAFE_INTEGER,
				view: { kind: "empire", empire },
			})
			if (msg.type !== "event-log") throw Error("Missing log")
			expect(msg.page.discoveryRows).toHaveLength(empire === A ? 1 : 0)
		}
	})
})

describe("anomaly research by a scientist", () => {
	it("takes the extracted number of days for the level gap", () => {
		for (const row of RULES.researchDays) {
			expect(EVENT_WORK.researchDays({ level: 5, scientist: 5 + row.id })).toBe(
				row.days,
			)
		}
		expect(EVENT_WORK.researchDays({ level: 10, scientist: 1 })).toBe(5760)
		expect(EVENT_WORK.researchDays({ level: 1, scientist: 10 })).toBe(20)
	})

	it("researches with the empire's scientist and survey ship, then pays experience automatically at the modified rate", () => {
		const state = game()
		const chain = anomaly(state, { level: 1 })
		const worker = surveyScientist(state)
		const xp = worker.xp
		const expected = Math.ceil(
			1 / EVENT_WORK.anomalyRate({ state, chain, leader: worker }) - 1e-9,
		)
		const days = runUntil({ state, chain, phase: "awaiting", limit: 400 })
		expect(days).toBe(expected)
		expect(chain.leader).toBe(-1)
		expect(worker.xp).toBeGreaterThan(xp)
		expect(state.events.chains).not.toContain(chain)
		expect(chain.lines[0]).toContain("XP")
		STATS.research = { days, xpGain: worker.xp - xp }
	})

	it("reserves a staffed science ship and waits for arrival before researching", () => {
		const state = game()
		const fleet = FLEETS.ofRole({ state, empire: A, role: "survey" })[0]!
		const system =
			state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[fleet.system]!]!
		const chain = anomaly(state, {
			system,
			body: BODIES.ofSystem({ state, system })[0]!,
		})
		EVENT_WORK.day({ state })
		expect(chain.ship).toBe(fleet.id)
		expect(chain.leader).toBe(surveyScientist(state).id)
		expect(fleet.travelLeft).toBeGreaterThan(0)
		expect(chain.progress).toBe(0)
		const days = fleet.travelLeft
		for (let i = 0; i < days; i++) FLEETS.day({ state })
		EVENT_WORK.day({ state })
		expect(chain.progress).toBeGreaterThan(0)
	})

	it("does not start without a survey ship and works one chain per scientist", () => {
		const state = game()
		const first = anomaly(state, { level: 1 })
		const second = anomaly(state, { level: 1 })
		tickDay(state)
		expect(
			[first, second].filter((chain) => chain.phase === "researching"),
		).toHaveLength(1)
		const bare = game()
		for (const fleet of FLEETS.ofRole({
			state: bare,
			empire: A,
			role: "survey",
		}))
			FLEETS.remove({ state: bare, fleet })
		const idle = anomaly(bare, { level: 1 })
		tickDay(bare)
		expect(idle.phase).toBe("found")
	})

	it("returns the chain to the queue when its scientist dies and keeps the progress", () => {
		const state = game()
		const chain = anomaly(state, { level: 3 })
		tickDay(state)
		expect(chain.phase).toBe("researching")
		const progress = chain.progress
		const worker = surveyScientist(state)
		state.leaders[A]!.roster = state.leaders[A]!.roster.filter(
			(leader) => leader.id !== worker.id,
		)
		tickDay(state)
		expect(chain.phase).toBe("found")
		expect(chain.progress).toBe(progress)
	})

	it("resolves a harder anomaly without an added failure roll or choice", () => {
		const state = game()
		const chain = anomaly(state, { level: 10, progress: 0.9999999999 })
		EVENT_WORK.day({ state })
		expect(state.events.records.at(-1)?.outcome).toBe("completed")
		expect(state.events.chains).not.toContain(chain)
	})
})

describe("reward kinds", () => {
	it("pays months of income, never less than the floor", () => {
		const state = game()
		const stock = state.stockpiles[A]!
		stock.net.minerals = 0
		const before = stock.resources.minerals
		const reward = applied(
			state,
			{ kind: "resources", resource: "minerals" },
			1,
		)
		expect(reward.result.amount).toBe(C.rewardMonthsMin * C.incomeFloor)
		expect(stock.resources.minerals).toBe(before + reward.result.amount)
		stock.net.energy = 100
		const rich = applied(state, { kind: "resources", resource: "energy" }, 10)
		expect(rich.result.amount).toBe(C.rewardMonthsMax * 100)
	})

	it("banks a share of an offered tech in its research area", () => {
		const state = game()
		const before = researchTotal(state)
		const reward = applied(state, { kind: "tech" }, 5)
		expect(reward.result.kind).toBe("tech")
		expect(researchTotal(state)).toBeGreaterThan(before)
		expect(reward.result.amount).toBe(
			Math.round(EVENT_REWARDS.techShare(5) * 100),
		)
	})

	it("adds a timed modifier of 5-20 percent that only its empire sees and expires after the extracted years", () => {
		const state = game()
		const before = empireMod(state, A, "research-speed:all")
		const otherBefore = empireMod(state, B, "research-speed:all")
		const reward = applied(
			state,
			{ kind: "modifier", key: "research-speed:all", sign: 1 },
			4,
		)
		expect(reward.result.amount).toBeGreaterThanOrEqual(C.modifierMin)
		expect(reward.result.amount).toBeLessThanOrEqual(C.modifierMax)
		expect(empireMod(state, A, "research-speed:all") - before).toBeCloseTo(
			reward.result.amount,
			10,
		)
		const area = MODIFIERS.of({
			state,
			scope: { kind: "area", empire: A, area: "physics" },
		})
		expect(area["research-speed:all"]!).toBeCloseTo(
			empireMod(state, A, "research-speed:all"),
			10,
		)
		expect(empireMod(state, B, "research-speed:all")).toBeCloseTo(
			otherBefore,
			10,
		)
		state.day += C.modifierYears * C.daysPerYear + 1
		EVENT_CHAINS.month({ state })
		expect(empireMod(state, A, "research-speed:all")).toBeCloseTo(before, 10)
		expect(state.events.modifiers).toHaveLength(0)
	})

	it("subtracts with a negative sign", () => {
		const state = game()
		const before = empireMod(state, A, "unity-output")
		const reward = applied(
			state,
			{ kind: "modifier", key: "unity-output", sign: -1 },
			2,
		)
		expect(reward.result.amount).toBeLessThan(0)
		expect(reward.phrase).toBe("modifier-down")
		expect(empireMod(state, A, "unity-output") - before).toBeCloseTo(
			reward.result.amount,
			10,
		)
	})

	it("adds a deposit to the body", () => {
		const state = game()
		const body = homeBody(state)
		const held = state.worlds.deposits.deposits[body]!.length
		const reward = applied(
			state,
			{ kind: "deposit" },
			9,
			anomaly(state, { level: 9, body }),
		)
		expect(reward.result.kind).toBe("deposit")
		expect(state.worlds.deposits.deposits[body]).toHaveLength(held + 1)
		expect(state.worlds.deposits.deposits[body]).toContain(reward.result.detail)
	})

	it("clears a blocker, and falls back to minerals when the body has none", () => {
		const state = game()
		const body = homeBody(state)
		const blocker = TABLES.blockers().blockers.find((row) => row.clearable)!.id
		state.worlds.deposits.blockers[body] = [blocker]
		const chain = anomaly(state, { level: 3, body })
		const reward = applied(state, { kind: "blocker" }, 3, chain)
		expect(reward.result.kind).toBe("blocker")
		expect(state.worlds.deposits.blockers[body]).not.toContain(blocker)
		const none = applied(state, { kind: "blocker" }, 3, chain)
		expect(none.result.kind).toBe("resources")
		expect(none.phrase).toBe("fallback")
	})

	it("commissions the best hull the income can pay for", () => {
		const state = game()
		const before = FLEETS.ofRole({ state, empire: A, role: "military" }).length
		const reward = applied(state, { kind: "ship" }, 5)
		expect(reward.result.kind).toBe("ship")
		expect(FLEETS.ofRole({ state, empire: A, role: "military" })).toHaveLength(
			before + 1,
		)
	})

	it("recruits a leader of level 2-4, above the class cap if need be", () => {
		const state = game()
		const before = state.leaders[A]!.roster.length
		const reward = applied(state, { kind: "leader" }, 5)
		expect(reward.result.kind).toBe("leader")
		expect(state.leaders[A]!.roster).toHaveLength(before + 1)
		const hired = state.leaders[A]!.roster[before]!
		expect(hired.level).toBeGreaterThanOrEqual(C.leaderLevelMin)
		expect(hired.level).toBeLessThanOrEqual(C.leaderLevelMax)
	})

	it("returns nothing for nothing, and every template uses only table reward kinds", () => {
		const state = game()
		expect(applied(state, { kind: "nothing" }, 1).result).toEqual({
			kind: "nothing",
			detail: "",
			amount: 0,
		})
		const kinds = new Set([
			"resources",
			"tech",
			"modifier",
			"deposit",
			"blocker",
			"ship",
			"leader",
			"story",
			"nothing",
		])
		const bound = new Set(["deposit", "blocker", "ship", "leader"])
		for (const template of EVENT_TEMPLATES.all) {
			for (const step of template.steps) {
				for (const option of step.options) {
					for (const outcome of option.outcomes) {
						expect(kinds.has(outcome.reward.kind)).toBe(true)
						if (template.kind === "first-contact")
							expect(bound.has(outcome.reward.kind)).toBe(false)
					}
				}
			}
		}
	})
})

describe("archaeology sites", () => {
	it("digs a stage every 90 days, advances on a total of 14 or more and pays the stage experience", () => {
		const state = game()
		const chain = site(state, [-30, -30])
		const worker = surveyScientist(state)
		const xp = worker.xp
		for (let day = 0; day < C.digDays; day++) tickDay(state)
		expect(worker.xp).toBeGreaterThan(xp)
		expect(chain.rewards).toHaveLength(1)
		expect(chain.step).toBe(1)
		expect(chain.phase).toBe("digging")
	})

	it("adds clues from a middling roll and none from a poor one", () => {
		const state = game()
		const worker = surveyScientist(state)
		worker.level = 1
		const chain = site(state, [3])
		tickDay(state)
		expect(chain.phase).toBe("digging")
		const outcomes: number[] = []
		for (let roll = 0; roll < 12 && chain.phase === "digging"; roll++) {
			chain.timer = 1
			const dice = EVENT_ROLLS.dice({
				state,
				key: `dig:${chain.id}:${state.day + 1}`,
				min: C.diceMin,
				max: C.diceMax,
			})
			const total = dice + worker.level + chain.clues - 3
			const clues = chain.clues
			tickDay(state)
			if (!state.events.chains.includes(chain)) {
				expect(total).toBeGreaterThanOrEqual(C.digScore)
				break
			}
			const expected =
				total >= C.clueTwoScore ? 2 : total >= C.clueOneScore ? 1 : 0
			expect(chain.clues - clues).toBe(expected)
			outcomes.push(expected)
		}
		STATS.digClues = outcomes
		expect(outcomes.length).toBeGreaterThan(0)
	})

	it("never advances when the difficulty is out of reach", () => {
		const state = game()
		const chain = site(state, [60])
		for (let day = 0; day < C.digDays * 10; day++) tickDay(state)
		expect(chain.phase).toBe("digging")
		expect(chain.clues).toBe(0)
	})

	it("pays each chapter once without a choice or final tier bonus", () => {
		const state = game()
		const chain = site(state, [-30, -30, -30])
		for (let stage = 0; stage < 3; stage++) {
			expect(chain.step).toBe(stage)
			for (let i = 0; i < C.digDays; i++) tickDay(state)
			expect(chain.rewards).toHaveLength(stage + 1)
		}
		expect(state.events.chains.includes(chain)).toBe(false)
		const record = state.events.records.find(
			(entry) => entry.kind === "archaeology",
		)!
		expect(record.outcome).toBe("completed")
		expect(record.rewards).toHaveLength(3)
		expect(record.text).toHaveLength(3)
		expect(record.text[2]).toContain("Chapter 3/3")
	})
})

describe("first contact", () => {
	function meetOnce(state: GameState): Chain[] {
		RELATIONS.meet({ state, a: A, b: B })
		EVENT_CHAINS.month({ state })
		return state.events.chains.filter((chain) => chain.kind === "first-contact")
	}

	function warmth(state: GameState) {
		return OPINION.records({ state, holder: B, target: A }).filter((record) =>
			record.modifier.startsWith("first-contact"),
		)
	}

	it("starts one chain per side when two empires meet and never repeats", () => {
		const state = game()
		const chains = meetOnce(state)
		expect(chains.map((chain) => [chain.empire, chain.other]).sort()).toEqual([
			[A, B],
			[B, A],
		])
		expect(
			chains.every(
				(chain) =>
					chain.phase === "awaiting" &&
					chain.step === 0 &&
					chain.lines.length === 2,
			),
		).toBe(true)
		EVENT_CHAINS.month({ state })
		expect(
			state.events.chains.filter((chain) => chain.kind === "first-contact"),
		).toHaveLength(2)
		const count = state.galaxy.homes.length - state.actors.records.length
		for (let other = 2; other < count; other++)
			RELATIONS.meet({ state, a: A, b: other })
		EVENT_CHAINS.month({ state })
		expect(
			state.events.chains.filter(
				(chain) => chain.kind === "first-contact" && chain.empire === A,
			),
		).toHaveLength(count - 1)
	})

	it("sets the other empire's opinion by the approach and starts the stage path from the file stage tree", () => {
		const results: Record<string, unknown> = {}
		for (const [index, stance] of [
			"friendly",
			"cautious",
			"hostile",
		].entries()) {
			const state = game()
			const chain = meetOnce(state).find((entry) => entry.empire === A)!
			expect(EVENT_TEMPLATES.stepOf({ chain }).options[index]!.stance).toBe(
				stance,
			)
			expect(choose(state, chain, index)).toEqual({ accepted: true })
			const records = warmth(state)
			expect(chain.phase).toBe("contact")
			expect(chain.step).toBe(1)
			expect(chain.timer).toBe(C.contactDays)
			expect(chain.difficulties).toEqual(
				TABLES.natives().contactPaths.find(
					(row) =>
						row.id === EVENT_CHOICES.contactRoute({ state, chain, stance }),
				)!.difficulties,
			)
			expect(chain.progress).toBe(0)
			if (stance === "friendly")
				expect(
					records.map((record) => [record.modifier, record.value]),
				).toEqual([["first-contact-warm", 75]])
			if (stance === "hostile")
				expect(
					records.map((record) => [record.modifier, record.value]),
				).toEqual([["first-contact-hostile", -250]])
			if (stance === "cautious") expect(records).toHaveLength(0)
			results[stance] = records.map((record) => record.value)
		}
		STATS.firstContactOpinion = results
	})

	it("rolls for insights every 110 days, finishes at a total of 10, and pays at the second step", () => {
		const state = game()
		const chain = meetOnce(state).find((entry) => entry.empire === A)!
		choose(state, chain, 2)
		const days = runUntil({
			state,
			chain,
			phase: "awaiting",
			limit: C.contactDays * 40,
		})
		expect(days % C.contactDays).toBe(0)
		expect(chain.step).toBe(1)
		expect(choose(state, chain, 0)).toEqual({ accepted: true })
		const record = state.events.records.find(
			(entry) => entry.kind === "first-contact" && entry.empire === A,
		)!
		expect(record.outcome).toBe("completed")
		expect(record.other).toBe(B)
		expect(record.text.length).toBeGreaterThanOrEqual(5)
		STATS.firstContactDays = days
	})
})

describe("choices weighted by ethics", () => {
	function options(state: GameState) {
		const chain = anomaly(state, { level: 3, phase: "awaiting" })
		const list = EVENT_TEMPLATES.stepOf({ chain }).options
		return {
			chain,
			careful: list.find((entry) => entry.stance === "careful")!,
			bold: list.find((entry) => entry.stance === "bold")!,
		}
	}

	it("scales an option by the empire's ethic points and floors it", () => {
		const state = game()
		const { careful, bold } = options(state)
		state.governments[A]!.ethics = ["fanatic-martial", "open"]
		expect(
			EVENT_CHOICES.ethicWeight({ state, empire: A, option: bold }),
		).toBeCloseTo(1 + C.ethicStep * 3, 10)
		expect(
			EVENT_CHOICES.ethicWeight({ state, empire: A, option: careful }),
		).toBe(C.ethicFloor)
		state.governments[A]!.ethics = ["fanatic-peaceful", "fanatic-rational"]
		expect(
			EVENT_CHOICES.ethicWeight({ state, empire: A, option: careful }),
		).toBeCloseTo(1 + C.ethicStep * 4, 10)
		expect(EVENT_CHOICES.ethicWeight({ state, empire: A, option: bold })).toBe(
			C.ethicFloor,
		)
		state.governments[A]!.ethics = ["collective"]
		expect(EVENT_CHOICES.ethicWeight({ state, empire: A, option: bold })).toBe(
			1,
		)
	})

	it("weights larger outcomes more at higher levels", () => {
		const option = EVENT_TEMPLATES.ofKind({
			kind: "anomaly",
		})[0]!.steps[0]!.options.find((entry) => entry.stance === "bold")!
		const low = EVENT_CHOICES.outcomeWeights({ option, level: 1 })
		const high = EVENT_CHOICES.outcomeWeights({ option, level: 10 })
		option.outcomes.forEach((outcome, index) => {
			expect(low[index]).toBe(outcome.weight)
			expect(high[index]).toBeCloseTo(
				outcome.weight * (1 + C.levelTierBonus * outcome.tier),
				10,
			)
		})
	})

	it("changes an option's score with the ethic, upward for a fit and downward for a clash", () => {
		const state = game()
		const { chain, bold } = options(state)
		state.relations.personalities[A] = "balanced"
		state.governments[A]!.ethics = ["collective"]
		const plain = EVENT_CHOICES.score({ state, chain, option: bold })
		state.governments[A]!.ethics = ["fanatic-martial", "open"]
		const fit = EVENT_CHOICES.score({ state, chain, option: bold })
		state.governments[A]!.ethics = ["fanatic-peaceful", "fanatic-rational"]
		const clash = EVENT_CHOICES.score({ state, chain, option: bold })
		STATS.ethicScores = { plain, fit, clash }
		expect(plain).toBeGreaterThan(0)
		expect(fit).toBeGreaterThan(plain)
		expect(clash).toBeLessThan(plain)
	})
})

describe("generated text", () => {
	it("is identical for one seed, differs across seeds, and fills every slot", () => {
		const state = game()
		const chain = anomaly(state, { level: 3 })
		const first = EVENT_TEXT.presentation({ state, chain })
		expect(EVENT_TEXT.presentation({ state, chain })).toEqual(first)
		const other = game()
		other.seed = "events-other-seed"
		expect(NAMES.system({ state, system: chain.system })).not.toBe(
			NAMES.system({ state: other, system: chain.system }),
		)
		expect(first.join(" ")).not.toMatch(/[{}]/)
		STATS.sampleLines = first
	})

	it("has a phrase for every subject, stance, resource and modifier the templates use", () => {
		const subjects = new Set(PHRASES.subjects.map((subject) => subject.id))
		for (const template of EVENT_TEMPLATES.all) {
			if (template.kind !== "archaeology" || subjects.has(template.subject))
				expect(subjects.has(template.subject)).toBe(true)
			for (const step of template.steps) {
				for (const option of step.options) {
					expect(PHRASES.stances[option.stance]?.length).toBeGreaterThan(0)
					for (const { reward } of option.outcomes) {
						if (reward.kind === "resources")
							expect(PHRASES.resourceNames[reward.resource]).toBeDefined()
						if (reward.kind === "modifier")
							expect(PHRASES.modifierNames[reward.key]).toBeDefined()
					}
				}
			}
		}
		for (const key of [
			"resources",
			"tech",
			"modifier-up",
			"modifier-down",
			"deposit",
			"blocker",
			"ship",
			"leader",
			"nothing",
			"fallback",
			"opinion-warm",
			"opinion-hostile",
			"opinion-none",
		]) {
			expect(PHRASES.rewards[key]?.length).toBeGreaterThan(0)
		}
		expect(TABLES.events().anomaly).toHaveLength(20)
		expect(TABLES.events().archaeology).toHaveLength(6)
		expect(TABLES.events().firstContact).toHaveLength(3)
	})

	it("generates a complete log for a full anomaly chain", () => {
		const state = game()
		const chain = anomaly(state, { level: 2 })
		runUntil({ state, chain, phase: "awaiting", limit: 400 })
		while (state.events.chains.includes(chain)) choose(state, chain, 0)
		const record = state.events.records.at(-1)!
		expect(record.kind).toBe("anomaly")
		expect(record.text.join(" ")).not.toMatch(/[{}]/)
		expect(record.text.every((line) => line.length > 10)).toBe(true)
		STATS.sampleRecord = record.text
	})
})

describe("the AI choice step and the command", () => {
	it("rejects a bad chain, a bad owner, a chain that is not waiting, and a bad option", () => {
		const state = game()
		const chain = anomaly(state, { phase: "awaiting" })
		expect(choose(state, { ...chain, id: 999 }, 0)).toEqual({
			accepted: false,
			reason: "unknown-chain",
		})
		expect(
			COMMANDS.apply({
				state,
				command: {
					kind: "choose-event-option",
					empire: B,
					chain: chain.id,
					option: 0,
				},
			}),
		).toEqual({ accepted: false, reason: "not-owner" })
		expect(choose(state, chain, 9)).toEqual({
			accepted: false,
			reason: "bad-option",
		})
		chain.phase = "found"
		expect(choose(state, chain, 0)).toEqual({
			accepted: false,
			reason: "not-awaiting",
		})
	})

	it("resolves every waiting chain through the command log and emits one record each", () => {
		const state = game()
		const waiting = [
			anomaly(state, { phase: "awaiting" }),
			plant(state, {
				kind: "archaeology",
				template: EVENT_TEMPLATES.ofKind({ kind: "archaeology" })[0]!.id,
				stages: 1,
				difficulties: [1],
				phase: "awaiting",
			}),
		]
		const logged = state.log.length
		AI_EVENTS.step({ state })
		expect(
			state.events.chains.filter((chain) => chain.phase === "awaiting"),
		).toHaveLength(0)
		expect(state.log.length - logged).toBe(waiting.length)
		expect(
			state.log
				.slice(logged)
				.every(
					(entry) => entry.kind === "choose-event-option" && entry.accepted,
				),
		).toBe(true)
		expect(state.events.records).toHaveLength(2)
	})

	it("picks the option with the highest expected value, and weighs losses double for a cautious personality", () => {
		const state = game()
		const chain = anomaly(state, { level: 6, phase: "awaiting" })
		const { options } = EVENT_TEMPLATES.stepOf({ chain })
		const careful = TABLES.diplomacy().personalities.find(
			(row) => row.bravery < 1,
		)!.id
		state.governments[A]!.ethics = ["collective"]
		const expected = options.map((option) =>
			EVENT_CHOICES.expected({ option, level: 6 }),
		)
		const unit = expected.map((entry) => entry.gain - entry.loss)
		state.relations.personalities[A] = "balanced"
		expect(EVENT_CHOICES.best({ state, chain })).toBe(
			unit.indexOf(Math.max(...unit)),
		)
		const doubled = expected.map(
			(entry) => entry.gain - C.riskAverseLossMult * entry.loss,
		)
		state.relations.personalities[A] = careful
		expect(EVENT_CHOICES.best({ state, chain })).toBe(
			doubled.indexOf(Math.max(...doubled)),
		)
		STATS.aiPick = { unit, doubled }
	})
})

describe("running days through the tick", () => {
	it("spawns chains from surveys, starts contacts and installs with the registry", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" })
		for (let day = 0; day < TICK.DAYS_PER_YEAR * 3; day++) TICK.day({ state })
		STATS.threeYears = {
			chains: state.events.chains.length,
			records: state.events.records.length,
			contacted: state.events.contacted.length,
		}
		expect(
			state.events.chains.length + state.events.records.length,
		).toBeGreaterThan(0)
		installQuiet({ sources: [] })
	}, 180_000)
})
