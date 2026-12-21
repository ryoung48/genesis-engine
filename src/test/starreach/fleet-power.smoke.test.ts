import { writeFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const SAVE_CORVETTE_POWER = 61.6
let state: GameState

beforeAll(() => {
	REGISTRY.installAll()
	state = STARREACH_GENERATION.create({ seed: "power-a", shape: "spiral_2" })
	for (let day = 0; day <= 30; day++) TICK.day({ state })
}, 120_000)

describe("fleet power", () => {
	it("rates a starting corvette like the game's own saves and adds up per ship", () => {
		const rows = state.empireTypes.map((_, empire) => empire).filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
		const seen = rows.map((empire) => {
			const ships = FLEETS.ofRole({ state, empire, role: "military" }).flatMap((fleet) => fleet.ships)
			const power = FLEET_POWER.ofEmpire({ state, empire })
			const design = ships[0] && state.designs[empire]!.designs[ships[0].design]
			return { empire, ships: ships.length, kinds: [...new Set(ships.map((ship) => ship.kind))], max: ships[0]?.max, weapons: design?.weapons, perShip: power / ships.length, power, weight: DIPLOMATIC_WEIGHT.breakdown({ state, empire }), economy: DIPLOMATIC_WEIGHT.economic({ state, empire }), tech: DIPLOMATIC_WEIGHT.tech({ state, empire }) }
		})
		if (process.env.DIAG_OUT !== undefined) writeFileSync(process.env.DIAG_OUT, JSON.stringify(seen))
		const corvettes = seen.filter((row) => row.kinds.length === 1 && row.kinds[0] === "corvette").map((row) => row.perShip).sort((a, b) => a - b)
		const median = corvettes[Math.floor(corvettes.length / 2)]!
		expect(median / SAVE_CORVETTE_POWER).toBeGreaterThan(0.75)
		expect(median / SAVE_CORVETTE_POWER).toBeLessThan(1.25)
		const fleet = FLEETS.ofRole({ state, empire: rows[0]!, role: "military" })[0]!
		const single = FLEET_POWER.ofShips({ state, empire: rows[0]!, ships: fleet.ships.slice(0, 1) })
		expect(FLEET_POWER.ofShips({ state, empire: rows[0]!, ships: [fleet.ships[0]!, fleet.ships[0]!] })).toBeCloseTo(2 * single, 6)
	})
})
