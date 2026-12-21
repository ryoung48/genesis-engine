import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_DESIGNS } from "@/model/starreach/ai/designs"
import { BIO_SET } from "@/model/starreach/bio-ships/set" // M35
import { COMMANDS } from "@/model/starreach/commands"
import { DESIGNER } from "@/model/starreach/designs"
import { SHIP_PREFERENCES } from "@/model/starreach/designs/preferences"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_LAYERS } from "@/model/starreach/designs/layers"
import type { Design } from "@/model/starreach/designs/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { TREE } from "@/model/starreach/research/tree"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { SlotKind } from "@/model/starreach/tables/types"
import { battleline } from "@/test/starreach/fleets-fixture"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const HULL_IDS = ["corvette", "destroyer", "cruiser", "battleship"] as const
type LineHull = (typeof HULL_IDS)[number]
const SMALL_EQUIVALENT: Record<SlotKind, number> = {
	small: 1,
	medium: 2,
	large: 4,
	launcher: 2,
	"point-defense": 1,
	"extra-large": 8,
	titanic: 16,
	"planet-killer": 0,
	hangar: 4,
}
const PLAN_SLOTS: Record<LineHull, number> = { corvette: 3, destroyer: 6, cruiser: 12, battleship: 24 }
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function tierSet({ maxTier }: { maxTier: number }): string[] {
	return TABLES.technology().techs.filter((tech) => tech.tier <= maxTier).map((tech) => tech.id)
}

const HULL_TECHS = ["destroyers", "cruisers", "battleships"]

function designsFor({ state, techs }: { state: GameState; techs: string[] }): Record<LineHull, Design | undefined> {
	state.techs[0] = [...new Set([...techs, ...HULL_TECHS])]
	DESIGNER.refresh({ state, empire: 0 })
	return Object.fromEntries(HULL_IDS.map((hull) => [hull, DESIGNER.current({ state, empire: 0, hull })])) as Record<LineHull, Design | undefined>
}

function weaponSlots(design: Design): number {
	let total = 0
	for (const section of design.sections) {
		for (const size of COMPONENTS.section({ id: section.section }).weapons) total += SMALL_EQUIVALENT[size]
	}
	return total
}

function checkDesign({ state, design }: { state: GameState; design: Design }): void {
	const ids = [
		design.reactor,
		design.thruster,
		design.sensor,
		...design.sections.flatMap((section) => section.utilities),
	]
	for (const id of ids) expect(PREREQUISITES.met({ state, empire: 0, techs: COMPONENTS.utility({ id }).prerequisites }), id).toBe(true)
	for (const section of design.sections) {
		expect(PREREQUISITES.met({ state, empire: 0, techs: COMPONENTS.section({ id: section.section }).prerequisites })).toBe(true)
		for (const id of section.weapons) expect(PREREQUISITES.met({ state, empire: 0, techs: COMPONENTS.weapon({ id }).prerequisites }), id).toBe(true)
	}
	expect(PREREQUISITES.met({ state, empire: 0, techs: COMPONENTS.hull({ id: design.hull }).prerequisites })).toBe(true)
	expect(design.stats.power).toBeGreaterThanOrEqual(0)
}

function summary(design: Design): Record<string, unknown> {
	return {
		id: design.id,
		line: design.line,
		sections: design.sections,
		reactor: design.reactor,
		thruster: design.thruster,
		sensor: design.sensor,
		weapons: design.weapons,
		weaponSlots: weaponSlots(design),
		stats: design.stats,
	}
}

function recordSet({ name, designs }: { name: string; designs: Record<LineHull, Design | undefined> }): void {
	STATS[name] = Object.fromEntries(
		HULL_IDS.map((hull) => [hull, designs[hull] === undefined ? null : summary(designs[hull]!)]),
	)
}

describe("starreach ship designs", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: "designs-a", shape: "spiral_2" }))
	}, 30000)

	afterAll(() => {
		REGISTRY.install({ domains: [] })
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/ship-design.json", `${JSON.stringify(STATS, null, 1)}\n`)
	})

	it("starts every empire with one corvette design from the start techs and no larger hull", () => {
		const state = fresh()
		battleline({ state })
		for (let empire = 0; empire < state.galaxy.homes.length - state.actors.records.length; empire++) {
			if (BIO_SET.uses({ state, empire })) continue // M35 bio empires start on maulers (bio-ships.smoke.test.ts)
			const corvette = DESIGNER.current({ state, empire, hull: "corvette" })!
			expect(corvette.line).toBe("mass-driver")
			expect(corvette.stats.power).toBeGreaterThanOrEqual(0)
			for (const hull of ["destroyer", "cruiser", "battleship"] as const) {
				expect(DESIGNER.current({ state, empire, hull })).toBeUndefined()
			}
		}
		const standard = [...state.species.keys()].find((empire) => !BIO_SET.uses({ state, empire }))! // M35
		const corvette = DESIGNER.current({ state, empire: standard, hull: "corvette" })!
		expect(corvette.weapons).toEqual([{ component: "mass-driver-small-1", count: 3 }])
		expect(corvette.stats.hull).toBe(200)
		expect(corvette.stats.speed).toBe(160)
		expect(corvette.stats.navalSize).toBe(5)
		expect(corvette.stats.cost.alloys).toBe(40 + 3 * 10 + 2 * 5 + 5 + 10 + 3 + 2 + 5)
		STATS.startCorvette = summary(corvette)
	})

	it("fits every hull with the planned weapon slots, only unlocked components and power at or above zero", () => {
		const state = fresh()
		const sets: Record<string, string[]> = {
			start: TABLES.technology().techs.filter((tech) => tech.startTech).map((tech) => tech.id),
			tier2: tierSet({ maxTier: 2 }),
			tier3: tierSet({ maxTier: 3 }),
			everything: tierSet({ maxTier: 5 }),
		}
		for (const [name, techs] of Object.entries(sets)) {
			const designs = designsFor({ state, techs })
			recordSet({ name, designs })
			for (const hull of HULL_IDS) {
				const design = designs[hull]!
				expect(design, `${name} ${hull}`).toBeDefined()
				checkDesign({ state, design })
				expect(weaponSlots(design), `${name} ${hull}`).toBe(PLAN_SLOTS[hull])
			}
		}
	})

	it("prefers the line with the highest damage per cost and upgrades components as techs unlock", () => {
		const state = fresh()
		const start = DESIGNER.current({ state, empire: 0, hull: "corvette" })!
		state.techs[0]!.push("mass-drivers-2")
		expect(DESIGNER.stale({ state, empire: 0 })).toBe(true)
		AI_DESIGNS.step({ state })
		const better = DESIGNER.current({ state, empire: 0, hull: "corvette" })!
		expect(better.id).toBeGreaterThan(start.id)
		expect(better.weapons[0]!.component).toBe("mass-driver-small-2")
		expect(better.stats.damagePerTick).toBeGreaterThan(start.stats.damagePerTick)
		expect(DESIGNER.stale({ state, empire: 0 })).toBe(false)
		const cost = DESIGNER.upgradeCost({ from: start, to: better })
		expect(cost.alloys).toBe(better.stats.cost.alloys! - start.stats.cost.alloys!)
		expect(DESIGNER.upgradeCost({ from: better, to: start })).toEqual({})
		const count = state.designs[0]!.designs.length
		state.techs[0]!.push("shields-1")
		AI_DESIGNS.step({ state })
		expect(state.designs[0]!.designs.length).toBe(count)
	})

	it("changes designs only through the command path and rejects a refresh with nothing new", () => {
		const state = fresh()
		battleline({ state })
		expect(COMMANDS.apply({ state, command: { kind: "design-ships", empire: 0 } })).toEqual({ accepted: false, reason: "designs-current" })
		expect(COMMANDS.apply({ state, command: { kind: "design-ships", empire: 999 } })).toEqual({ accepted: false, reason: "invalid-empire" })
		state.techs[0]!.push("lasers-2", "autocannons-1")
		expect(COMMANDS.apply({ state, command: { kind: "design-ships", empire: 0 } }).accepted).toBe(true)
		expect(DESIGNER.current({ state, empire: 0, hull: "corvette" })!.line).not.toBe("autocannon")
		state.designs[0]!.preferences.doctrine = "spearhead"
		DESIGNER.refresh({ state, empire: 0 })
		expect(DESIGNER.current({ state, empire: 0, hull: "corvette" })!.line).toBe("autocannon")
	})

	it("drops to lower tiers until power is not negative when a reactor cannot carry the best parts", () => {
		const state = fresh()
		const weak = tierSet({ maxTier: 5 }).filter((id) => !["fusion-power", "cold-fusion-power", "antimatter-power", "zero-point-power"].includes(id))
		const designs = designsFor({ state, techs: weak })
		for (const hull of HULL_IDS) {
			const design = designs[hull]!
			expect(design.reactor).toBe(`reactor-${hull}-1`)
			checkDesign({ state, design })
		}
		const best = tierSet({ maxTier: 5 })
		const strong = designsFor({ state: fresh(), techs: best })
		const strongShields = strong.battleship!.sections.flatMap((section) => section.utilities).filter((id) => id.startsWith("shield")).length
		const weakShields = designs.battleship!.sections.flatMap((section) => section.utilities).filter((id) => id.startsWith("shield")).length
		expect(weakShields).toBeLessThanOrEqual(strongShields)
		recordSet({ name: "fissionOnly", designs })
	})

	it("splits utility slots by the empire's armor and shield ratios, as the saves do: 2:1 on a corvette, 4:1 on a frigate", () => {
		const state = fresh()
		designsFor({ state, techs: tierSet({ maxTier: 3 }) })
		const split = (ratios: { armorRatio: number; shieldsRatio: number }): number[] => {
			Object.assign(state.designs[0]!.preferences, ratios)
			DESIGNER.refresh({ state, empire: 0 })
			const utilities = DESIGNER.current({ state, empire: 0, hull: "corvette" })!.sections.flatMap((section) => section.utilities)
			return ["armor", "shield"].map((kind) => utilities.filter((id) => id.startsWith(`${kind}-small`)).length)
		}
		expect(split({ armorRatio: 0.7, shieldsRatio: 0.2 })).toEqual([2, 1])
		expect(split({ armorRatio: 0.2, shieldsRatio: 0.7 })).toEqual([1, 2])
		expect(split({ armorRatio: 0.4, shieldsRatio: 0.4 })).toEqual([2, 1])
	})

	it("builds a frigate with a torpedo, a small gun and a 4:1 or 1:4 split once torpedoes are known", () => {
		const state = fresh()
		battleline({ state })
		expect(DESIGNER.current({ state, empire: 0, hull: "frigate" })).toBeUndefined()
		state.techs[0]!.push("torpedoes-1", "fusion-power", "cold-fusion-power", "reactor-boosters-1")
		const split = (ratios: { armorRatio: number; shieldsRatio: number }): number[] => {
			Object.assign(state.designs[0]!.preferences, ratios)
			DESIGNER.refresh({ state, empire: 0 })
			const design = DESIGNER.current({ state, empire: 0, hull: "frigate" })!
			expect(design.role).toBe("explosive")
			expect(design.sections.flatMap((section) => section.weapons)).toContain("torpedo-1")
			const utilities = design.sections.flatMap((section) => section.utilities)
			return ["armor", "shield"].map((kind) => utilities.filter((id) => id.startsWith(`${kind}-small`)).length)
		}
		expect(split({ armorRatio: 0.7, shieldsRatio: 0.2 })).toEqual([4, 1])
		expect(split({ armorRatio: 0.2, shieldsRatio: 0.7 })).toEqual([1, 4])
	})

	it("rolls doctrine, weapon and defense preference with the weights of game_start.140", () => {
		const state = fresh()
		PERSONALITY.assign({ state, empire: 0, id: "assimilators" })
		const rolls = 300
		const seen = { doctrine: 0, weapon: 0, defense: 0 }
		for (let roll = 0; roll < rolls; roll++) {
			state.seed = `preference-roll-${roll}`
			SHIP_PREFERENCES.rollEmpire({ state, empire: 0 })
			const { doctrine, weapon, armorRatio } = state.designs[0]!.preferences
			if (doctrine === "spearhead") seen.doctrine += 1
			if (weapon === "kinetic") seen.weapon += 1
			if (armorRatio === 0.7) seen.defense += 1
		}
		expect(Math.abs(seen.doctrine / rolls - 20 / 29)).toBeLessThan(0.1)
		expect(Math.abs(seen.weapon / rolls - 10 / 13)).toBeLessThan(0.1)
		expect(Math.abs(seen.defense / rolls - 5 / 8)).toBeLessThan(0.1)
	})

	it("mounts the preferred weapon type where the role allows it, and any gun when it fits nowhere", () => {
		const state = fresh()
		battleline({ state })
		state.techs[0]!.push("lasers-2", "lasers-3")
		const line = (weapon: "energy" | "kinetic" | "strike-craft"): string => {
			state.designs[0]!.preferences.weapon = weapon
			DESIGNER.refresh({ state, empire: 0 })
			return DESIGNER.current({ state, empire: 0, hull: "corvette" })!.line
		}
		expect(line("energy")).toBe("laser")
		expect(line("kinetic")).toBe("mass-driver")
		expect(["laser", "mass-driver"]).toContain(line("strike-craft"))
	})

	it("passes only the penetration share of a hit around shields and armor", () => {
		const weapon = COMPONENTS.weapon({ id: "mass-driver-small-1" })
		const layers = { shield: 1000, armor: 1000, hull: 1000 }
		DESIGN_LAYERS.hit({ layers, weapon: { ...weapon, shieldPenetration: 0, armorPenetration: 0 }, damage: 10, hardening: DESIGN_LAYERS.NO_HARDENING })
		expect(layers).toEqual({ shield: 1000 - 10 * weapon.shieldDamage, armor: 1000, hull: 1000 })
		const partial = { shield: 1000, armor: 1000, hull: 1000 }
		DESIGN_LAYERS.hit({ layers: partial, weapon: { ...weapon, shieldPenetration: 0.25, armorPenetration: 0 }, damage: 100, hardening: DESIGN_LAYERS.NO_HARDENING })
		expect(partial.shield).toBeCloseTo(1000 - 75 * weapon.shieldDamage)
		expect(partial.armor).toBeCloseTo(1000 - 25 * weapon.armorDamage)
		expect(partial.hull).toBe(1000)
		const spill = { shield: 15, armor: 10, hull: 100 }
		DESIGN_LAYERS.hit({ layers: spill, weapon: { ...weapon, shieldDamage: 1, shieldPenetration: 0, armorDamage: 1, armorPenetration: 0, hullDamage: 1 }, damage: 40, hardening: DESIGN_LAYERS.NO_HARDENING })
		expect(spill).toEqual({ shield: 0, armor: 0, hull: 85 })
		const corvette = DESIGNER.current({ state: fresh(), empire: 0, hull: "corvette" })!
		expect(DESIGN_LAYERS.of(corvette.stats).hull).toBe(corvette.stats.hull)
	})

	it("picks only components whose strategic resources the empire can supply", () => {
		const state = fresh()
		const rare = ["nebular-gas", "lattice-crystals", "volatile-particulates", "void-ore", "dark-flux"] as const
		const stock = state.stockpiles[0]!
		for (const resource of rare) {
			stock.resources[resource] = 0
			stock.net[resource] = 0
		}
		state.techs[0] = [...new Set([...tierSet({ maxTier: 5 }), ...HULL_TECHS])]
		AI_DESIGNS.step({ state })
		const usedCosts = (design: Design) =>
			[...design.sections.flatMap((section) => [...section.weapons.map((id) => COMPONENTS.weapon({ id }).cost), ...section.utilities.map((id) => COMPONENTS.utility({ id }).cost)])]
		for (const hull of HULL_IDS) {
			const design = DESIGNER.current({ state, empire: 0, hull })!
			for (const cost of usedCosts(design)) expect(Object.keys(cost)).toEqual(["alloys"])
			expect(Object.keys(design.stats.cost)).toEqual(["alloys"])
		}
		const poor = DESIGNER.current({ state, empire: 0, hull: "battleship" })!
		expect(DESIGNER.stale({ state, empire: 0 })).toBe(false)
		stock.resources["volatile-particulates"] = 1000
		stock.net["nebular-gas"] = 1
		expect(DESIGNER.stale({ state, empire: 0 })).toBe(true)
		AI_DESIGNS.step({ state })
		const rich = DESIGNER.current({ state, empire: 0, hull: "battleship" })!
		expect(rich.id).toBeGreaterThan(poor.id)
		expect(rich.stats.cost["volatile-particulates"]).toBeGreaterThan(0)
		expect(rich.stats.cost["nebular-gas"]).toBeGreaterThan(0)
		expect(rich.stats.cost["lattice-crystals"]).toBeUndefined()
		expect(DESIGNER.stale({ state, empire: 0 })).toBe(false)
	})

	it("keeps hull designs and tech unlocks consistent with the tree", () => {
		for (const hull of COMPONENTS.hulls) for (const tech of hull.prerequisites) expect(TREE.tech({ id: tech })).toBeDefined()
		const state = fresh()
		const before = STATE.hash(state)
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH * 2 })
		expect(STATE.hash(state)).not.toBe(before)
		for (let empire = 0; empire < state.designs.length - state.actors.records.length; empire++) {
			expect(DESIGNER.stale({ state, empire })).toBe(false)
		}
	})
})
