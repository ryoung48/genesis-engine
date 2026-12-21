import { beforeAll, describe, expect, it } from "vitest"
import { COMMAND_LOG } from "@/model/starreach/commands/log"
import { EXPLAIN } from "@/model/starreach/explain"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { PANELS } from "@/model/starreach/panels"
import type { PanelId, PanelView } from "@/model/starreach/panels/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WORKER_MESSAGES } from "@/model/starreach/worker-protocol/messages"

const YEARS = 6
const DAYS_PER_YEAR = 360
const EMPIRE = 0
const PANEL_IDS: readonly PanelId[] = ["empire", "colony", "tech", "fleets", "diplomacy", "community", "market", "traditions", "politics", "species", "starbases", "designs", "intel"]
let state: GameState

beforeAll(() => {
	REGISTRY.installAll()
	state = STARREACH_GENERATION.create({ seed: "panels-a", shape: "spiral_2" })
	TICK.advance({ state, days: YEARS * DAYS_PER_YEAR })
}, 240_000)

function build(panel: PanelId, subject: number): PanelView {
	return PANELS.of({ state, panel, empire: EMPIRE, subject })
}

describe("panels", () => {
	it("builds every panel with rectangular, non-empty tables", () => {
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		for (const panel of PANEL_IDS) {
			const view = build(panel, panel === "colony" ? colony.id : 0)
			expect(view.title).not.toBe("")
			expect(view.sections.length).toBeGreaterThan(0)
			for (const section of view.sections) {
				for (const row of section.rows) expect(row.cells.length).toBe(section.columns.length)
			}
			const met = state.species.some((_, other) => other !== EMPIRE && state.relations.contact[EMPIRE * state.species.length + other] === 1)
			const expected = panel === "diplomacy" ? met : panel !== "starbases" || state.starbases.bases.some((base) => base.empire === EMPIRE)
			expect([panel, view.sections.some((section) => section.rows.length > 0)]).toEqual([panel, expected])
		}
	})

	it("accounts for built and queued districts against colony capacity", () => {
		const colony = state.colonies.find(entry => entry.empire === EMPIRE)!
		const view = build("colony", colony.id)
		const values = new Map(view.sections.find(section => section.heading === "Colony status")!.rows.map(row => [row.cells[0]!.text, row.cells[1]!.text]))
		const [built, slots] = values.get("Districts built")!.split(" / ").map(Number)
		const queued = colony.queue.filter(item => item.kind === "district").length
		expect(built).toBe(Object.values(colony.districts).reduce((sum, count) => sum + count, 0))
		expect(Number(values.get("Queued districts"))).toBe(queued)
		expect(Number(values.get("Free slots"))).toBe(Math.max(0, slots! - built! - queued))
		expect(view.sections.find(section => section.heading === "Districts")?.columns).toEqual(["Type", "Built", "Capacity"])
	})

	it("gives every explainable cell a non-empty breakdown", () => {
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		const requests = PANEL_IDS.flatMap((panel) => build(panel, panel === "colony" ? colony.id : 0).sections)
			.flatMap((section) => section.rows)
			.flatMap((row) => row.cells)
			.filter((cell) => cell.explain !== null)
		expect(requests.length).toBeGreaterThan(10)
		for (const cell of requests) {
			const answer = EXPLAIN.answer({ state, ...cell.explain! })
			expect([JSON.stringify(cell.explain), answer.lines.length > 0]).toEqual([JSON.stringify(cell.explain), true])
			expect(Number.isFinite(answer.total)).toBe(true)
		}
	})

	it("answers a panel request through the worker message builder", () => {
		const response = WORKER_MESSAGES.panel({ state, request: { panel: "empire", empire: EMPIRE, subject: 0 } })
		expect(response.type).toBe("panel")
	})

	it("shows an unknown colony as an empty panel instead of failing", () => {
		const view = build("colony", 999_999)
		expect(view.sections).toEqual([])
	})
})

describe("command log cap", () => {
	it("keeps the newest entries and a bounded length", () => {
		const copy = STATE.deserialize(STATE.serialize(state))
		copy.log = []
		for (let index = 0; index < COMMAND_LOG.LOG_KEEP * 3; index++) {
			COMMAND_LOG.record({ state: copy, entry: { day: index, kind: "set-policy", accepted: true, reason: "", command: { kind: "set-policy" } } })
		}
		expect(copy.log.length).toBeLessThanOrEqual(COMMAND_LOG.LOG_KEEP + 500)
		expect(copy.log.length).toBeGreaterThanOrEqual(COMMAND_LOG.LOG_KEEP)
		expect(copy.log.at(-1)!.day).toBe(COMMAND_LOG.LOG_KEEP * 3 - 1)
	})
})
