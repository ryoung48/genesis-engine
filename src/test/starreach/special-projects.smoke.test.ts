import { beforeAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { EVENT_CHAINS } from "@/model/starreach/events"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { Chain } from "@/model/starreach/events/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const A = 0
const PROJECTS = TABLES.projects()
const LIMIT = 4000
let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function plant(state: GameState, template: string): Chain {
	const chain: Chain = {
		id: state.events.nextChain,
		empire: A,
		other: -1,
		system: state.galaxy.homes[A]!,
		body: -1,
		kind: "project",
		template,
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
	}
	state.events.nextChain += 1
	state.events.chains.push(chain)
	return chain
}

function runToAwaiting(state: GameState, chain: Chain): number {
	let days = 0
	while (chain.phase !== "awaiting" && days < LIMIT) {
		state.day += 1
		EVENT_CHAINS.day({ state, surveyed: [] })
		days += 1
	}
	return days
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: "projects-1", shape: "spiral_2" }))
}, 120_000)

describe("special projects", () => {
	it("extracts the project rows and one template per row", () => {
		const pool = PROJECTS.projects.filter((row) => !row.story)
		expect(pool.length).toBe(219)
		expect(PROJECTS.projects.length - pool.length).toBe(73) // M45: 51 plus the 19 Extreme Frontiers and 4 Unplugged story projects
		expect(EVENT_TEMPLATES.ofKind({ kind: "project" })).toHaveLength(pool.length)
	})

	it("finishes a fixed-time project in its days at base progress and pays the extracted experience", () => {
		const state = game()
		const row = PROJECTS.projects.find((entry) => entry.cost === 0)!
		const chain = plant(state, row.id)
		const worker = state.leaders[A]!.roster.find((leader) => leader.class === "scientist")!
		worker.traits = []
		const xp = worker.xp
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })
		const speed = PROJECTS.constants[0].baseProgress + (mods[`research-speed:${row.department}`] ?? 0) + (mods["research-speed:all"] ?? 0)
		const days = runToAwaiting(state, chain)
		expect(Math.abs(days - (row.days * (PROJECTS.constants[0].baseProgress / speed) + 1))).toBeLessThanOrEqual(2)
		const bonus = (mods["leader-xp"] ?? 0) + (mods["leader-xp:scientist"] ?? 0) + (worker.isRuler ? (mods["ruler-xp"] ?? 0) : 0)
		expect(worker.xp - xp).toBeCloseTo(PROJECTS.constants[0].experience * (1 + bonus), 6)
	})

	it("resolves through the single option into a reward and leaves the queue", () => {
		const state = game()
		const row = PROJECTS.projects.find((entry) => entry.cost === 0)!
		const chain = plant(state, row.id)
		runToAwaiting(state, chain)
		expect(COMMANDS.apply({ state, command: { kind: "choose-event-option", empire: A, chain: chain.id, option: 0 } })).toEqual({ accepted: true })
		expect(state.events.chains.includes(chain)).toBe(false)
		expect(state.events.records.some((record) => record.kind === "project")).toBe(true)
	})

	it("paces a cost-based project by the department's net research", () => {
		const slow = game()
		const fast = game()
		const row = PROJECTS.projects.find((entry) => entry.cost > 0)!
		const department = row.department
		slow.stockpiles[A]!.net[department] = 10
		fast.stockpiles[A]!.net[department] = 40
		const slowDays = runToAwaiting(slow, plant(slow, row.id))
		const fastDays = runToAwaiting(fast, plant(fast, row.id))
		expect(slowDays).toBeGreaterThan(fastDays)
	})
})
