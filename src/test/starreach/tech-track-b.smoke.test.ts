import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { COMBAT } from "@/model/starreach/combat"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { COUNTER } from "@/model/starreach/designs/counter"
import { DESIGN_LAYERS } from "@/model/starreach/designs/layers"
import { DESIGN_LAYOUT } from "@/model/starreach/designs/layout"
import type { Layout } from "@/model/starreach/designs/layout/types"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { TABLES } from "@/model/starreach/tables"
import type { ShipRole } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const EMPIRE = 0
const TECHS = TABLES.technology()
const SHIPS_TABLE = TABLES.ships()
const KEPT = [
	"afterburners-1",
	"afterburners-2",
	"armor-hardeners-1",
	"armor-hardeners-2",
	"shield-hardeners-1",
	"shield-hardeners-2",
	"auxiliary-fire-control",
	"combat-computers-1",
	"combat-computers-2",
	"combat-computers-3",
	"combat-computers-autonomous",
	"energy-torpedoes-1",
	"energy-torpedoes-2",
	"kinetic-artillery-1",
	"kinetic-artillery-2",
	"regenerative-hull-tissue",
	"shield-rechargers-1",
	"space-defense-station-1",
]
const DROPPED = [
	"crystal-armor-1",
	"crystal-armor-2",
	"extradimensional-weapon-1",
	"scourge-missile-1",
	"swarm-strike-craft-1",
	"amoeba-strike-craft-1",
	"mining-drone-weapon-1",
	"space-cloud-weapon-1",
	"space-whale-weapon-1",
	"strike-craft-skrand",
]
const FAR_HOLD = 500
const SEED = "tech-track-b"

let base: ArrayBuffer

function rich(state: GameState, techs: string[]): void {
	state.techs[EMPIRE] = [...new Set([...techs, "destroyers", "cruisers", "battleships"])]
	const stock = state.stockpiles[EMPIRE]!.resources as Record<string, number>
	for (const row of [...SHIPS_TABLE.weapons, ...SHIPS_TABLE.utilities, ...SHIPS_TABLE.computers, ...SHIPS_TABLE.sections]) {
		for (const key of Object.keys(row.cost)) stock[key] = 1000
	}
	DESIGNER.refresh({ state, empire: EMPIRE })
}

function everyTech(): string[] {
	return TECHS.techs.map((tech) => tech.id)
}

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function layoutOf({ state, hull, role }: { state: GameState; hull: "corvette" | "cruiser"; role: ShipRole }): Layout {
	return DESIGN_LAYOUT.build({ hull, role, available: COMPONENTS.available({ state, empire: EMPIRE }), profile: COUNTER.profileOf({ state, empire: EMPIRE }), preference: state.designs[EMPIRE]!.preferences })
}

function withAux({ layout, id }: { layout: Layout; id: string }): Layout {
	const sections = layout.sections.map((section) => ({
		...section,
		utilities: section.utilities.map((utility) => (COMPONENTS.utility({ id: utility }).slot === "aux" ? id : utility)),
	}))
	return { ...layout, sections }
}

describe("starreach tech track B", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
	})
	afterAll(() => {
		REGISTRY.install({ domains: [] })
	})

	it("the kept track-B techs are in the tech table and the event-only ones stay out", () => {
		const ids = new Set(TECHS.techs.map((tech) => tech.id))
		for (const id of KEPT) expect(ids.has(id), id).toBe(true)
		for (const id of DROPPED) expect(ids.has(id), id).toBe(false)
	})

	it("every new weapon, utility and computer is gated by the tech its row names", () => {
		const rows = [
			...SHIPS_TABLE.weapons.filter((row) => row.line === "energy-torpedo" || row.line === "kinetic-artillery"),
			...SHIPS_TABLE.utilities.filter((row) => ["afterburner", "shield-booster", "auto-repair", "fire-control", "shield-hardener", "armor-hardener"].includes(row.kind)),
			...SHIPS_TABLE.computers.filter((row) => row.tier > 0),
		]
		expect(rows.length).toBeGreaterThan(30)
		for (const row of rows) {
			expect(row.prerequisites.length, row.id).toBeGreaterThan(0)
			const state = fresh()
			const known = [...state.techs[EMPIRE]!]
			rich(state, known)
			const open = COMPONENTS.available({ state, empire: EMPIRE })
			const ids = new Set([...open.weapons, ...open.utilities, ...open.computers].map((entry) => entry.id))
			expect(ids.has(row.id), row.id).toBe(false)
			rich(state, [...known, ...row.prerequisites])
			const after = COMPONENTS.available({ state, empire: EMPIRE })
			const afterIds = new Set([...after.weapons, ...after.utilities, ...after.computers].map((entry) => entry.id))
			expect(afterIds.has(row.id), row.id).toBe(true)
		}
	})

	it("a computer changes the ship's combat numbers and the range it holds", () => {
		const state = fresh()
		rich(state, everyTech())
		const layout = layoutOf({ state, hull: "cruiser", role: "gunship" })
		const stats = (computer: string) => DESIGN_STATS.of({ layout: { ...layout, computer } })
		const plain = stats("computer-default")
		const line = stats("computer-line-advanced")
		const picket = stats("computer-picket-advanced")
		const artillery = stats("computer-artillery-advanced")
		const torpedo = stats("computer-torpedo-advanced")
		expect(line.fireRate).toBeGreaterThan(plain.fireRate)
		expect(line.accuracy).toBeGreaterThan(plain.accuracy)
		expect(picket.tracking).toBeGreaterThan(plain.tracking)
		expect(artillery.rangeMult).toBeGreaterThan(0)
		expect(artillery.holdRange).toBeGreaterThan(picket.holdRange)
		expect(torpedo.holdRange).toBe(SHIPS_TABLE.computers.find((row) => row.id === "computer-torpedo-advanced")!.rangeValue)
		expect(stats("computer-line-autonomous").fireRate).toBeGreaterThan(line.fireRate)
		expect(line.cost.alloys).toBeGreaterThan(plain.cost.alloys!)
	})

	it("a short-range weapon only shoots at ships that hold close, and falls back when none do", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		unlockHulls({ state, empire: 0 })
		unlockHulls({ state, empire: 1 })
		state.fleets.fleets = []
		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		const system = state.galaxy.systemOwner.findIndex((owner) => owner === -1)
		spawnShips({ state, empire: 0, system, kind: "corvette", count: 3 })
		const near = spawnShips({ state, empire: 1, system, kind: "corvette", count: 1 }).ships[0]!
		const far = spawnShips({ state, empire: 1, system, kind: "corvette", count: 1 }).ships[0]!
		const designs = state.designs[1]!.designs
		const distant = { ...designs[far.design]!, id: designs.length, stats: { ...designs[far.design]!.stats, holdRange: FAR_HOLD } }
		designs.push(distant)
		far.design = distant.id
		for (const ship of [near, far]) {
			ship.max = { shield: 0, armor: 0, hull: 100000 }
			ship.layers = { shield: 0, armor: 0, hull: 100000 }
		}
		for (let day = 0; day < 10; day++) COMBAT.day({ state })
		expect(near.layers.hull).toBeLessThan(100000)
		expect(far.layers.hull).toBe(100000)
		near.layers.hull = 0
		const fleet = state.fleets.fleets.find((entry) => entry.ships.includes(near))!
		fleet.ships = fleet.ships.filter((ship) => ship !== near)
		for (let day = 0; day < 10; day++) COMBAT.day({ state })
		expect(far.layers.hull).toBeLessThan(100000)
	})

	it("afterburners raise speed and evasion, shield rechargers raise shields, fire control raises accuracy", () => {
		const state = fresh()
		rich(state, everyTech())
		const layout = layoutOf({ state, hull: "cruiser", role: "gunship" })
		const baseline = DESIGN_STATS.of({ layout: withAux({ layout, id: "reactor-booster-1" }) })
		const speed = DESIGN_STATS.of({ layout: withAux({ layout, id: "afterburner-2" }) })
		const shield = DESIGN_STATS.of({ layout: withAux({ layout, id: "shield-booster-1" }) })
		const control = DESIGN_STATS.of({ layout: withAux({ layout, id: "fire-control-1" }) })
		expect(speed.speed).toBeGreaterThan(baseline.speed)
		expect(speed.evasion).toBeGreaterThan(baseline.evasion)
		expect(shield.shield).toBeGreaterThan(baseline.shield)
		expect(control.accuracy).toBeGreaterThan(baseline.accuracy)
		const weapon = COMPONENTS.weapon({ id: "mass-driver-small-1" })
		const boosted = { accuracy: weapon.accuracy + control.accuracy, tracking: weapon.tracking }
		expect(COMBAT.hitChance({ weapon: boosted, tracking: 0, evasion: 0 })).toBeGreaterThan(COMBAT.hitChance({ weapon, tracking: 0, evasion: 0 }))
	})

	it("armor and shield hardeners cut the damage a layer takes", () => {
		const state = fresh()
		rich(state, everyTech())
		const layout = layoutOf({ state, hull: "cruiser", role: "gunship" })
		const baseline = DESIGN_STATS.of({ layout: withAux({ layout, id: "reactor-booster-1" }) })
		const armored = DESIGN_STATS.of({ layout: withAux({ layout, id: "armor-hardener-2" }) })
		const shielded = DESIGN_STATS.of({ layout: withAux({ layout, id: "shield-hardener-2" }) })
		expect(armored.armorHardening).toBeGreaterThan(baseline.armorHardening)
		expect(shielded.shieldHardening).toBeGreaterThan(baseline.shieldHardening)
		const weapon = COMPONENTS.weapon({ id: "mass-driver-small-1" })
		const shot = (hardening: { shield: number; armor: number }) => {
			const layers = { shield: 100, armor: 100, hull: 100 }
			DESIGN_LAYERS.hit({ layers, weapon: { ...weapon, shieldPenetration: 0, armorPenetration: 0 }, damage: 10, hardening })
			return layers
		}
		const plain = shot(DESIGN_LAYERS.NO_HARDENING)
		const hard = shot({ shield: shielded.shieldHardening, armor: 0 })
		expect(100 - hard.shield).toBeCloseTo((100 - plain.shield) * (1 - shielded.shieldHardening), 9)
	})

	it("energy torpedoes and kinetic artillery are long-range heavy weapons that deal damage", () => {
		const state = fresh()
		rich(state, everyTech())
		const open = COMPONENTS.available({ state, empire: EMPIRE })
		const heavy = open.weapons.filter((row) => row.line === "energy-torpedo" || row.line === "kinetic-artillery")
		expect(heavy.map((row) => row.line)).toEqual(expect.arrayContaining(["energy-torpedo", "kinetic-artillery"]))
		const autocannon = COMPONENTS.weapon({ id: "autocannon-large-1" })
		for (const row of heavy) {
			expect(row.range).toBeGreaterThan(autocannon.range)
			expect(COMPONENTS.damagePerTick({ weapon: row })).toBeGreaterThan(0)
		}
	})

	it("hull and armor regenerate slowly in combat and five times faster out of it", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		unlockHulls({ state, empire: 0 })
		unlockHulls({ state, empire: 1 })
		state.fleets.fleets = []
		const system = state.galaxy.systemOwner.findIndex((owner) => owner === -1)
		const ship = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 }).ships[0]!
		const designs = state.designs[0]!.designs
		const healer = { ...designs[ship.design]!, id: designs.length, stats: { ...designs[ship.design]!.stats, hullRegen: 0.05, armorRegen: 0.1 } }
		designs.push(healer)
		ship.design = healer.id
		ship.max = { shield: 0, armor: 1000, hull: 1000 }
		ship.layers = { shield: 0, armor: 100, hull: 100 }
		COMBAT.day({ state })
		expect(ship.layers.hull).toBeCloseTo(100 + 1000 * 0.05 * 0.01 * 5, 9)
		expect(ship.layers.armor).toBeCloseTo(100 + 1000 * 0.1 * 0.01 * 5, 9)
		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		const enemy = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 }).ships[0]!
		enemy.max = { shield: 0, armor: 0, hull: 1e9 }
		enemy.layers = { shield: 0, armor: 0, hull: 1e9 }
		ship.layers = { shield: 0, armor: 100, hull: 100 }
		COMBAT.day({ state })
		expect(state.combat.fought).toContain(state.fleets.fleets.find((fleet) => fleet.ships.includes(ship))!.id)
		expect(ship.layers.hull).toBeCloseTo(100 + 1000 * 0.05 * 0.01, 9)
		expect(ship.layers.armor).toBeCloseTo(100 + 1000 * 0.1 * 0.01, 9)
	})

	it("the AI designs ships with a computer matching the role and mixes roles by its doctrine", () => {
		const state = fresh()
		rich(state, everyTech())
		const record = state.designs[EMPIRE]!
		expect(["spearhead", "battleline", "barrage", "strike-wing", "ambush", "phalanx"]).toContain(record.preferences.doctrine)
		record.preferences.doctrine = "phalanx"
		DESIGNER.refresh({ state, empire: EMPIRE })
		const roles = record.slots.cruiser.map((slot) => slot.role)
		expect(roles.length).toBeGreaterThan(1)
		for (const slot of record.slots.cruiser) {
			const design = record.designs[slot.design]!
			const computer = COMPONENTS.computer({ id: design.computer })
			expect(computer.hulls).toContain("cruiser")
			expect(computer.tier).toBeGreaterThanOrEqual(3)
			expect(design.role).toBe(slot.role)
		}
		const counts = new Map<string, number>()
		const total = 20
		for (let issued = 0; issued < total; issued++) {
			const design = DESIGNER.current({ state, empire: EMPIRE, hull: "cruiser" })!
			DESIGNER.issue({ state, empire: EMPIRE, design: design.id })
			counts.set(design.role, (counts.get(design.role) ?? 0) + 1)
		}
		for (const slot of record.slots.cruiser) expect(Math.abs((counts.get(slot.role) ?? 0) - slot.share * total)).toBeLessThanOrEqual(1)
		expect(counts.size).toBeGreaterThan(1)
	})

	it("an AI artillery design uses the long-range weapons and an artillery computer", () => {
		const state = fresh()
		rich(state, everyTech())
		const layout = layoutOf({ state, hull: "cruiser", role: "artillery" })
		expect(COMPONENTS.computer({ id: layout.computer }).role).toBe("artillery")
		const weapons = DESIGN_STATS.weapons({ layout }).map((group) => COMPONENTS.weapon({ id: group.component }))
		expect(weapons.every((weapon) => weapon.roles.includes("artillery"))).toBe(true)
	})

	it("defense platforms need space-defense-station-1", () => {
		const state = fresh()
		expect(STARBASE_CATALOG.PLATFORM.prerequisites).toEqual(["space-defense-station-1"])
		const system = state.galaxy.homes[EMPIRE]!
		const command = { kind: "build-platform", empire: EMPIRE, system } as const
		state.techs[EMPIRE] = state.techs[EMPIRE]!.filter((tech) => tech !== "space-defense-station-1")
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
	})
})
