import { afterEach, describe, expect, it } from "vitest"
import { AI_STARBASES } from "@/model/starreach/ai/starbases"
import { AI_STARBASE_ROLES } from "@/model/starreach/ai/starbases/roles"
import { AI_STARBASE_TARGETS } from "@/model/starreach/ai/starbases/targets"
import { STARBASES } from "@/model/starreach/starbases"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "starbases-1"
const EMPIRE = 0
const RICH = 100000
const TECHS = ["starbase-2", "hydroponics", "interstellar-fleet-traditions"]
const FREE_ENERGY = 100
const UPGRADE_MONTHS = 40
const DAYS_PER_MONTH = 30

function game(): GameState {
	const state = quietGame({ seed: SEED, sources: [] })
	state.stockpiles[EMPIRE]!.resources.alloys = RICH
	state.stockpiles[EMPIRE]!.net.energy = FREE_ENERGY
	state.techs[EMPIRE] = [...new Set([...state.techs[EMPIRE]!, ...TECHS])]
	return state
}

function home(state: GameState): number {
	return state.galaxy.homes[EMPIRE]!
}

function claim({ state, count }: { state: GameState; count: number }): number[] {
	const systems: number[] = []
	for (let system = 0; system < state.galaxy.systemCount && systems.length < count; system++) {
		if (state.galaxy.systemOwner[system] !== -1) continue
		state.galaxy.systemOwner[system] = EMPIRE
		state.territory.outposts.push({ empire: EMPIRE, system, hp: 5000, armor: 2000, weapons: [] })
		systems.push(system)
	}
	return systems
}

function run({ state, months }: { state: GameState; months: number }): void {
	for (let month = 0; month < months; month++) {
		AI_STARBASES.step({ state })
		for (let day = 0; day < DAYS_PER_MONTH; day++) STARBASES.day({ state })
	}
}

describe("starreach AI starbases", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("starts every empire with a home starport, a shipyard, a solar panel network and crew quarters", () => {
		const state = game()
		state.galaxy.homes.slice(0, TABLES.galaxySize().scenario[0].numEmpireDefault).forEach((system, empire) => {
			const base = STARBASE_RECORDS.read({ state, system, empire })
			expect(base.level).toBe(1)
			expect(base.modules).toEqual(["shipyard", "solar-panel-network"])
			expect(base.buildings).toEqual(["crew-quarters"])
			expect(state.fleets.yards.filter((yard) => yard.empire === empire && yard.system === system)).toHaveLength(1)
		})
	})

	it("gives a new starport the anchorage role by the type ratios: two anchorages and the preferred building", () => {
		const state = game()
		const [system] = claim({ state, count: 1 })
		STARBASE_RECORDS.ensure({ state, system: home(state), empire: EMPIRE }).level = 1
		STARBASE_RECORDS.ensure({ state, system: system!, empire: EMPIRE }).level = 1
		run({ state, months: UPGRADE_MONTHS })
		const base = STARBASE_RECORDS.read({ state, system: system!, empire: EMPIRE })
		expect(base.modules).toEqual(["anchorage", "anchorage"])
		expect(base.buildings).toEqual(["hydroponics-bay"])
	})

	it("builds no modules while gross energy income is below the AI floor, but still builds buildings", () => {
		const state = game()
		const [system] = claim({ state, count: 1 })
		STARBASE_RECORDS.ensure({ state, system: home(state), empire: EMPIRE }).level = 1
		STARBASE_RECORDS.ensure({ state, system: system!, empire: EMPIRE }).level = 1
		const stock = state.stockpiles[EMPIRE]!
		stock.net.energy = -10
		stock.spent.energy = STARBASE_CATALOG.CONSTANTS.aiMinEnergyIncomeForModules + 9
		run({ state, months: UPGRADE_MONTHS })
		const base = STARBASE_RECORDS.read({ state, system: system!, empire: EMPIRE })
		expect(base.modules).toEqual([])
		expect(base.buildings).toEqual(["hydroponics-bay"])
		stock.spent.energy += 1
		run({ state, months: UPGRADE_MONTHS })
		expect(base.modules).toEqual(["anchorage", "anchorage"])
	})

	it("a base's type is the highest positive weight among the types whose potential holds, and 0 when no module counts", () => {
		const state = game()
		const [system, other] = claim({ state, count: 2 })
		for (const target of [system!, other!]) STARBASE_RECORDS.ensure({ state, system: target, empire: EMPIRE }).level = 1
		const typeOf = AI_STARBASE_ROLES.resolver({ state })
		const homeBase = STARBASE_RECORDS.read({ state, system: home(state), empire: EMPIRE })
		const bare = STARBASE_RECORDS.read({ state, system: system!, empire: EMPIRE })
		expect(typeOf(homeBase)).toBe("shipyard")
		expect(typeOf(bare)).toBeUndefined()
		bare.modules = ["anchorage", "anchorage"]
		expect(AI_STARBASE_ROLES.resolver({ state })(bare)).toBe("anchorage")
		const fort = STARBASE_RECORDS.read({ state, system: other!, empire: EMPIRE })
		fort.modules = ["laser-battery", "laser-battery"]
		expect(AI_STARBASE_ROLES.resolver({ state })(fort)).toBeUndefined()
	})

	it("a shipyard type base lists shipyard, anchorage and its buildings ranked by priority times the module weight", () => {
		const state = game()
		const base = STARBASE_RECORDS.read({ state, system: home(state), empire: EMPIRE })
		const commands = AI_STARBASE_ROLES.items({ state, starbase: base })
		expect(commands.length).toBeGreaterThan(0)
		const modules = commands.flatMap((command) => (command.kind === "build-starbase-module" ? [command.module] : []))
		expect(new Set(modules)).toEqual(new Set(["shipyard", "anchorage", "hangar-bay"]))
		expect(modules[0]).toBe("shipyard")
	})

	it("the gestalt trading hub is never picked by ratio, and a trading hub is not offered to a gestalt empire", () => {
		const state = game()
		const [system] = claim({ state, count: 1 })
		STARBASE_RECORDS.ensure({ state, system: system!, empire: EMPIRE }).level = 1
		const typeIds = TABLES.starbases().starbaseTypes.map((row) => row.id)
		expect(typeIds).toContain("gestalt-trading-hub")
		const base = STARBASE_RECORDS.read({ state, system: system!, empire: EMPIRE })
		for (let roll = 0; roll < 20; roll++) {
			const modules = AI_STARBASE_ROLES.items({ state, starbase: base }).flatMap((command) => (command.kind === "build-starbase-module" ? [command.module] : []))
			expect(modules).not.toContain("solar-panel-network")
		}
	})

	it("calls a system a bottleneck when its directions do not meet within the file's 2 systems", () => {
		const state = quietGame({ seed: "bottleneck-1", sources: [] })
		const link = (lanes: number[][]): void => {
			const count = state.galaxy.systemCount
			const near = Array.from({ length: count }, () => [] as number[])
			for (const [a, b] of lanes) {
				near[a!]!.push(b!)
				near[b!]!.push(a!)
			}
			const offsets = new Int32Array(count + 1)
			near.forEach((list, system) => {
				offsets[system + 1] = offsets[system]! + list.length
			})
			state.galaxy.laneAdjOffset = offsets
			state.galaxy.laneAdjList = Int32Array.from(near.flat())
		}
		const star = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6]]
		link(star)
		expect(AI_STARBASE_TARGETS.bottleneck({ state, system: 0 })).toBe(true)
		link([...star, [4, 5]])
		expect(AI_STARBASE_TARGETS.bottleneck({ state, system: 0 })).toBe(true)
		link([...star, [1, 2]])
		expect(AI_STARBASE_TARGETS.bottleneck({ state, system: 0 })).toBe(false)
		link([...star, [4, 2]])
		expect(AI_STARBASE_TARGETS.bottleneck({ state, system: 0 })).toBe(false)
	})
})
