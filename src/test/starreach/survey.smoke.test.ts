import { RNG } from "@/model/shared/random/rng"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { FOG } from "@/model/starreach/fog"
import { mkdirSync, writeFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { spawnShips } from "@/test/starreach/fleets-fixture"
import { AI_SURVEY } from "@/model/starreach/ai/survey"
import { COMBAT } from "@/model/starreach/combat"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEET_INFO } from "@/model/starreach/fleets/info"
import { FLEETS } from "@/model/starreach/fleets"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { BODIES } from "@/model/starreach/generation/bodies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import { STATE } from "@/model/starreach/state"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const SEEDS = ["explore-1", "explore-2", "explore-3"]
const SHAPE = "spiral_2"
const YEARS = 10
const CHECKPOINT_YEARS = [1, 5, 10]
const HOME_CLUSTER_SYSTEMS = 10
const domains = [REGISTRY.REGISTRATIONS.economy, { ...REGISTRY.REGISTRATIONS.fleets, aiSteps: [] },{...LEADERS.registration,modifierSources:[],monthlySteps:[]}]

function game(seed: string): GameState {
	REGISTRY.install({ domains })
	return STARREACH_GENERATION.create({seed, shape:SHAPE})
}

function explorers(seed: string): GameState {
	REGISTRY.install({ domains:[...domains,REGISTRY.REGISTRATIONS.exploration] })
	return STARREACH_GENERATION.create({seed, shape:SHAPE})
}

function scout(state: GameState, empire: number): Fleet {
	return FLEETS.ofRole({ state, empire, role: "survey" })[0]!
}

function surveyRate(state: GameState, fleet: Fleet): number {
	return TRAVEL.MOVEMENT.surveySpeedMult * Math.max(0, 1 + (FLEETS.modifiersOf({ state, fleet })["survey-speed"] ?? 0))
}

function goTo(state: GameState, fleet: Fleet, system: number): void {
	const result = COMMANDS.apply({ state, command: { kind: "move-fleet", empire: fleet.empire, fleet: fleet.id, stops: [system] } })
	expect(result).toEqual({ accepted: true })
}

type DriverResult = {
	surveyedAtYear: Record<string, number[]>
	daysToHomeCluster: number[]
}

function runDriver(seed: string, scoutsPerEmpire: number): DriverResult {
	const state = explorers(seed)
	const empires = state.galaxy.homes.length
	if (scoutsPerEmpire === 2) {
		for (let empire = 0; empire < empires; empire++) {
			const second=FLEETS.spawn({
				state,
				empire,
				system: state.galaxy.homes[empire]!,
				role: "survey",
				ships: [SHIPS.create({ state, empire, kind: "survey", design: SHIPS.NO_DESIGN })],
			})
			const rng = RNG.createStringRng({ seed: `${seed}:second:${empire}` })
			POOL.enlist({ state, empire, candidate: POOL.draw({ state, empire, class: "scientist", rng }), isHeir: false }).assignment = { kind: "fleet", id: second.id }
		}
	}
	const initial = Array.from(state.galaxy.homes.keys(), (empire) =>
		KNOWLEDGE.surveyedCount({ state, empire }),
	)
	const surveyedAtYear: Record<string, number[]> = {}
	const daysToHomeCluster: number[] = Array(empires).fill(-1)
	const total = YEARS * TICK.DAYS_PER_YEAR
	for (let day = 1; day <= total; day++) {
		TICK.day({ state })
		const sampled = day % TICK.DAYS_PER_YEAR === 0
		const needsCluster = daysToHomeCluster.includes(-1) && day % 10 === 0
		if (!sampled && !needsCluster) continue
		const counts = Array.from(state.galaxy.homes.keys(), (empire) =>
			KNOWLEDGE.surveyedCount({ state, empire }),
		)
		if (needsCluster) {
			counts.forEach((count, empire) => {
				if (daysToHomeCluster[empire] === -1 && count - initial[empire]! >= HOME_CLUSTER_SYSTEMS) {
					daysToHomeCluster[empire] = day
				}
			})
		}
		const year = day / TICK.DAYS_PER_YEAR
		if (sampled && CHECKPOINT_YEARS.includes(year)) surveyedAtYear[String(year)] = counts
	}
	for (let empire = 0; empire < empires; empire++) {
		for (const fleet of FLEETS.ofRole({ state, empire, role: "survey" })) {
			expect(fleet.surveyProgress).toBeLessThan(KNOWLEDGE.SURVEY_PROGRESS)
		}
	}
	return { surveyedAtYear, daysToHomeCluster }
}

function mean(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length
}

describe("starreach exploration", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("starts with the home system and its lane neighbors surveyed, and nothing else", () => {
		const state = game(SEEDS[0]!)
		const { galaxy } = state
		galaxy.homes.forEach((home, empire) => {
			const known = new Set<number>([home])
			for (let i = galaxy.laneAdjOffset[home]!; i < galaxy.laneAdjOffset[home + 1]!; i++) {
				known.add(galaxy.laneAdjList[i]!)
			}
			expect(KNOWLEDGE.surveyedCount({ state, empire })).toBe(known.size)
			for (const system of known) {
				expect(KNOWLEDGE.isSurveyed({ state, empire, system })).toBe(true)
			}
		})
		expect(state.fleets.fleets.filter((fleet) => fleet.role === "survey").length).toBe(galaxy.homes.length)
		galaxy.homes.forEach((home, empire) => expect(scout(state, empire).system).toBe(home))
	})

	it("hides bodies of unsurveyed systems and shows bodies with habitability once surveyed", () => {
		const state = game(SEEDS[0]!)
		const { galaxy, worlds } = state
		const home = galaxy.homes[0]!
		const own = KNOWLEDGE.visibleBodies({ state, empire: 0, system: home })
		expect(own.length).toBe(worlds.systems.bodyCount[home]!)
		expect(own.some((body) => body.habitability > 0)).toBe(true)

		const target = KNOWLEDGE.nextTarget({ state, empire: 0, from: home, exclude: [], closed: new Set() })!
		expect(target.path.length).toBeGreaterThan(0)
		const system = target.system
		expect(KNOWLEDGE.isSurveyed({ state, empire: 0, system })).toBe(false)
		expect(worlds.systems.bodyCount[system]!).toBeGreaterThan(0)
		expect(worlds.systems.starClass[system]).toBeTruthy()
		expect(KNOWLEDGE.visibleBodies({ state, empire: 0, system })).toEqual([])

		const fleet = scout(state, 0)
		goTo(state, fleet, system)
		TICK.advance({ state, days: FLEETS.etaDays({ state, fleet, to: system }) })
		expect(fleet.system).toBe(system)
		const rate = surveyRate(state, fleet)
		const perBody = Math.ceil(KNOWLEDGE.SURVEY_PROGRESS / rate)
		expect(perBody).toBeGreaterThanOrEqual(30)
		let days = 0
		while (KNOWLEDGE.partial({ state, empire: 0, system }).length === 0) {
			expect(days).toBeLessThan(400)
			TICK.advance({ state, days: 1 })
			days++
		}
		expect(days).toBeGreaterThanOrEqual(perBody)
		expect(KNOWLEDGE.isSurveyed({ state, empire: 0, system })).toBe(false)
		const worker = KNOWLEDGE.scientist({ state, fleet })!
		const idle = fleet.surveyProgress
		worker.assignment = { kind: "none" }
		TICK.advance({ state, days: 10 })
		expect(fleet.surveyProgress).toBe(idle)
		worker.assignment = { kind: "fleet", id: fleet.id }
		expect(KNOWLEDGE.visibleBodies({ state, empire: 0, system })).toHaveLength(1)
		const partial = FOG.system({ state, view: { kind: "empire", empire: 0 }, system })
		expect(partial.surveyed).toBe(false)
		expect(partial.completed).toHaveLength(1)
		expect(partial.bodies.slice(1).every((body) => !body.deposits.length)).toBe(true)
		while (!KNOWLEDGE.isSurveyed({ state, empire: 0, system })) {
			expect(days).toBeLessThan(worlds.systems.bodyCount[system]! * (perBody + 140))
			TICK.advance({ state, days: 1 })
			days++
		}
		expect(days).toBeGreaterThanOrEqual(worlds.systems.bodyCount[system]! * perBody)
		expect(KNOWLEDGE.visibleBodies({ state, empire: 0, system }).length).toBe(worlds.systems.bodyCount[system]!)
	})

	it("surveying takes 30 progress at 0.5 a day plus the bonus, and the ship flies to the nearest unsurveyed body first", () => {
		const state = game(SEEDS[0]!)
		const home = state.galaxy.homes[0]!
		const system = KNOWLEDGE.nextTarget({ state, empire: 0, from: home, exclude: [], closed: new Set() })!.system
		const fleet = scout(state, 0)
		goTo(state, fleet, system)
		TICK.advance({ state, days: FLEETS.etaDays({ state, fleet, to: system }) })
		expect(fleet.system).toBe(system)
		const entry = { ...fleet.at }
		const bodies = BODIES.ofSystem({ state, system })
		const nearest = bodies.reduce((best, body) => (TRAVEL.distance({ from: entry, to: TRAVEL.bodyPoint({ state, body }) }) < TRAVEL.distance({ from: entry, to: TRAVEL.bodyPoint({ state, body: best }) }) ? body : best))
		TICK.advance({ state, days: 1 })
		expect(fleet.focus).toBe(nearest)
		const destination = TRAVEL.bodyPoint({ state, body: nearest })
		expect(TRAVEL.distance({ from: fleet.at, to: destination })).toBeLessThan(TRAVEL.distance({ from: entry, to: destination }))
		expect(fleet.at).not.toEqual(destination)
		const approach = fleet.inbound
		for (let day = 0; day < approach; day++) {
			expect(fleet.surveyProgress).toBe(0)
			const before = TRAVEL.distance({ from: fleet.at, to: destination })
			TICK.advance({ state, days: 1 })
			expect(TRAVEL.distance({ from: fleet.at, to: destination })).toBeLessThan(before)
		}
		expect(fleet.at).toEqual(destination)
		TICK.advance({ state, days: 1 })
		expect(fleet.surveyProgress).toBeCloseTo(surveyRate(state, fleet), 9)
		expect(TRAVEL.MOVEMENT.surveyBaseTime).toBe(30)
		expect(TRAVEL.MOVEMENT.surveySpeedMult).toBe(0.5)
	})

	it("the scientist's own traits count towards survey speed and ship speed", () => {
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.economy, { ...REGISTRY.REGISTRATIONS.fleets, aiSteps: [] }, LEADERS.registration] })
		const state = STARREACH_GENERATION.create({ seed: SEEDS[0]!, shape: SHAPE })
		const fleet = scout(state, 0)
		const worker = KNOWLEDGE.scientist({ state, fleet })!
		const before = surveyRate(state, fleet)
		const speed = FLEETS.speedOf({ state, fleet })
		worker.traits = [...worker.traits, "roamer"]
		MODIFIERS.invalidate()
		expect(surveyRate(state, fleet)).toBeCloseTo(before * (1 + 0.1 / (1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })["survey-speed"] ?? 0))), 6)
		expect(FLEETS.speedOf({ state, fleet })).toBeGreaterThan(speed)
		const stats = FLEET_INFO.speeds({ state, fleet })
		expect(stats.survey?.rate).toBeCloseTo(surveyRate(state, fleet), 9)
		expect(stats.survey?.modifiers.some((line) => line.value === 0.1)).toBe(true)
		expect(stats.speed).toBeCloseTo(FLEETS.speedOf({ state, fleet }) * TRAVEL.starFactor({ state, system: fleet.system }), 9)
		expect(stats.modifiers.length).toBeGreaterThan(0)
	})

	it("leaving a system mid-survey restarts the survey", () => {
		const state = game(SEEDS[1]!)
		const home = state.galaxy.homes[0]!
		const target = KNOWLEDGE.nextTarget({ state, empire: 0, from: home, exclude: [], closed: new Set() })!.system
		const fleet = scout(state, 0)
		const travel = FLEETS.etaDays({ state, fleet, to: target })
		goTo(state, fleet, target)
		TICK.advance({ state, days: travel })
		expect(fleet.system).toBe(target)
		while (fleet.surveyProgress < 5) TICK.advance({ state, days: 1 })
		goTo(state, fleet, home)
		expect(fleet.surveyProgress).toBe(0)
		TICK.advance({ state, days: FLEETS.etaDays({ state, fleet, to: home }) })
		expect(fleet.system).toBe(home)
		expect(KNOWLEDGE.isSurveyed({ state, empire: 0, system: target })).toBe(false)
	})

	it("a survey fleet pays 0.5 energy a month and the second target follows the first", () => {
		const state = game(SEEDS[1]!)
		const fleet = scout(state, 0)
		expect(state.stockpiles[0]!.shipUpkeep.energy).toBeGreaterThanOrEqual(SHIPS.CIVILIAN.survey.upkeepEnergy)
		const home = state.galaxy.homes[0]!
		const first = KNOWLEDGE.nextTarget({ state, empire: 0, from: home, exclude: [], closed: new Set() })!.system
		const second = KNOWLEDGE.nextTarget({ state, empire: 0, from: first, exclude: [first], closed: new Set() })!.system
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: 0, fleet: fleet.id, stops: [first, second] } })
		let days = 0
		while (fleet.system !== second) {
			expect(days).toBeLessThan(3000)
			TICK.advance({ state, days: 1 })
			days++
		}
		expect(KNOWLEDGE.isSurveyed({ state, empire: 0, system: first })).toBe(true)
	})

	it("the survey AI never routes a scout to or through a system holding a hostile fleet", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: SEEDS[0]!, shape: SHAPE })
		const home = state.galaxy.homes[0]!
		const nearest = KNOWLEDGE.nextTarget({ state, empire: 0, from: home, exclude: [], closed: new Set() })!.system
		spawnShips({ state, empire: 1, system: nearest, kind: "corvette", count: 1 })
		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		AI_SURVEY.step({ state })
		const route = scout(state, 0).route.map((step) => step.system)
		expect(route.length).toBeGreaterThan(0)
		expect(route).not.toContain(nearest)
	})

	it("knowledge survives serialize, deserialize and hash", () => {
		const state = game(SEEDS[2]!)
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: 0, fleet: scout(state, 0).id, stops: [KNOWLEDGE.nextTarget({ state, empire: 0, from: state.galaxy.homes[0]!, exclude: [], closed: new Set() })!.system] } })
		TICK.advance({ state, days: 45 })
		const copy = STATE.deserialize(STATE.serialize(state))
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		expect(Array.from(copy.knowledge.surveyed)).toEqual(Array.from(state.knowledge.surveyed))
		expect(copy.fleets).toEqual(state.fleets)
	})

	it("the default survey AI surveys at the pace the survey time allows", () => {
		const report: Record<string, unknown> = {}
		for (const scoutsPerEmpire of [1, 2]) {
			const runs = SEEDS.map((seed) => runDriver(seed, scoutsPerEmpire))
			const summary: Record<string, unknown> = {}
			for (const year of CHECKPOINT_YEARS) {
				const counts = runs.flatMap((run) => run.surveyedAtYear[String(year)]!)
				summary[`meanSurveyedYear${year}`] = mean(counts)
				summary[`minSurveyedYear${year}`] = Math.min(...counts)
				summary[`maxSurveyedYear${year}`] = Math.max(...counts)
				const ceiling =
					scoutsPerEmpire * Math.floor((year * TICK.DAYS_PER_YEAR) / KNOWLEDGE.SURVEY_PROGRESS) + 14
				expect(Math.max(...counts)).toBeLessThanOrEqual(ceiling)
			}
			const cluster = runs.flatMap((run) => run.daysToHomeCluster)
			const reached = cluster.filter((days) => days > 0)
			summary.homeClusterReachedShare = reached.length / cluster.length
			summary.meanDaysToHomeCluster = mean(reached)
			report[`scouts${scoutsPerEmpire}`] = summary
			const ten = runs.flatMap((run) => run.surveyedAtYear["10"]!)
			expect(mean(ten)).toBeGreaterThan(mean(runs.flatMap(run=>run.surveyedAtYear["5"]!)))
		}
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/exploration.json", JSON.stringify(report, null, 2))
	})
})
