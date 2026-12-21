import { writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY_EXPLAIN } from "@/model/starreach/economy/explain"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const OUT = "C:/Users/rayou/AppData/Local/Temp/claude/s/566547152348/scratchpad/ms/earlyinc/diag.json"
const MONTHS = Number(process.env.EARLYINC_MONTHS ?? 24)

describe("earlyinc diag", () => {
	it("explains", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: "expand-a", shape: "spiral_2" })
		for (let month = 0; month < MONTHS; month++) TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		const out: Record<string, unknown> = {}
		const empires = state.stockpiles
			.map((_, e) => e)
			.filter((e) => ACTOR_ROSTER.kindOf({ state, empire: e }) === "regular" && state.empireTypes[e]!.origin === "default" && GESTALT.gestaltKind({ kind: state.empireTypes[e]!.kind }) === undefined && !state.governments[e]!.nomadic)
			.slice(0, 4)
		for (const empire of empires) {
			const colony = state.colonies.find((c) => c.empire === empire)!
			const one: Record<string, unknown> = { kind: state.empireTypes[empire]!.kind, stability: colony.stability, groups: colony.groups, civics: state.governments[empire]!.civics, buildings: colony.buildings, districts: colony.districts }
			for (const key of ["job-output:all", "job-output:worker", "job-output:farmer", "job-output:technician", "job-output:metallurgist", "job-output:miner", "job-output:artisan", "unity-output", "trade-output", "consumer-goods-upkeep", "pop-upkeep"]) one[`key:${key}`] = COLONY.explainGroup({ state, colony, group: colony.groups[0]!, key: key as never })
			for (const resource of ["energy", "alloys", "consumer-goods", "food", "minerals", "unity", "trade", "influence"] as const) one[`income:${resource}`] = ECONOMY_EXPLAIN.income({ state, empire, resource })
			out[empire] = one
		}
		writeFileSync(OUT, JSON.stringify(out, null, 1))
	}, 900_000)
})
