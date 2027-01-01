import { describe, expect, it } from "vitest"
import type { RaidRecord, WarRecord } from "@/model/history/record/types"
import { WAR_DAMAGE } from "@/model/history/record/war-damage"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { SPRAWL_DAMAGE } from "@/ui/genesis/renderer/settlement-sprawl/damage"
import type { House } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const { yearMs } = STATE_CLOCK
const raid = { provinceId: 3, timeMs: 10 * yearMs, success: true } as RaidRecord
const war = {
	sieges: [
		{
			province: 5,
			timeMs: 10 * yearMs,
			endTimeMs: 11 * yearMs,
			outcome: "stormed",
			beats: [],
		},
	],
} as unknown as WarRecord
const at = (years: number) =>
	WAR_DAMAGE.at({ wars: [war], raids: [raid], timeMs: years * yearMs })

const houses: House[] = Array.from({ length: 100 }, (_, k) => ({
	kind: "gable",
	size: 1,
	outlying: false,
	at: [1, 0, 0],
	elevation: k,
}))
const gutted = (stage: "burning" | "mending") =>
	SPRAWL_DAMAGE.wreck({
		damage: { harm: 3, stage },
		houses,
		ways: [],
		seed: 1,
	}).houses.filter(({ kind }) => kind !== "gable" && kind !== "plume")

describe("war damage", () => {
	it("smokes, is mended and then forgotten", () => {
		expect(at(9).size).toBe(0)
		expect(at(10.5).get(3)).toEqual({ harm: 2, stage: "burning" })
		expect(at(10.5).get(5)).toEqual({ harm: 1, stage: "burning" })
		expect(at(12).get(5)).toEqual({ harm: 3, stage: "burning" })
		expect(at(12).get(3)).toEqual({ harm: 2, stage: "mending" })
		expect(at(20).size).toBe(0)
	})

	it("restores some of the same buildings while mending", () => {
		const burnt = gutted("burning").map(({ elevation }) => elevation)
		const left = gutted("mending").map(({ elevation }) => elevation)
		expect(burnt.length).toBeGreaterThan(50)
		expect(left.length).toBeLessThan(burnt.length)
		expect(left.every((id) => burnt.includes(id))).toBe(true)
	})
})
