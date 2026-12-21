import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { ZONES } from "@/model/starreach/colonies/zones"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TREE } from "@/model/starreach/research/tree"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { TechUnlockKind } from "@/model/starreach/tables/types"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

const TABLE = TABLES.technology()
const ECONOMY = TABLES.economy()
const BLOCKERS = TABLES.blockers()
const SHIPS = TABLES.ships()
const STARBASES = TABLES.starbases()
const SPECIES_EXT = TABLES.speciesExt()
const EVERYTHING = TABLE.techs.map((tech) => tech.id)

const ROWS: Record<TechUnlockKind, readonly { id: string; prerequisites: string[] }[]> = {
	district: ECONOMY.districts,
	"zone-slot": ECONOMY.zoneSlots,
	zone: [],
	building: [...ECONOMY.buildings, ...TABLES.branchOffices().buildings],
	"capital-tier": ECONOMY.capitalTiers,
	blocker: BLOCKERS.blockers,
	hull: SHIPS.hulls,
	section: SHIPS.sections,
	weapon: [...SHIPS.weapons, ...TABLES.apocalypse().weapons], // M29b: the planet-killer rows (M32) carry their tech prerequisites
	utility: SHIPS.utilities,
	"starbase-level": STARBASES.starbaseLevels,
	"starbase-module": STARBASES.starbaseModules,
	"starbase-building": STARBASES.starbaseBuildings,
	craft: SHIPS.craft,
	aura: SHIPS.auras,
	army: TABLES.armies().armyTypes,
	modding: SPECIES_EXT.moddingRules,
	"robot-stage": SPECIES_EXT.robotStages,
	megastructure: TABLES.megastructures().megastructureStages,
	terraform: TABLES.terraform().terraformLinks,
	computer: SHIPS.computers,
	platform: STARBASES.platforms,
}

let base: ArrayBuffer

function fresh(): GameState {
	return clone(base)
}

function withTechs({ state, without }: { state: GameState; without: readonly string[] }): void {
	state.techs[0] = EVERYTHING.filter((id) => !without.includes(id))
}

describe("starreach research unlocks", () => {
	beforeAll(() => {
		base = buildBase({ seed: "unlocks-a", withSources: true })
	})
	afterAll(resetRegistry)

	it("lists every row with prerequisites as an unlock of exactly those techs", () => {
		const listed = new Map<string, string[]>()
		for (const tech of TABLE.techs) {
			for (const unlock of tech.unlocks) {
				const key = `${unlock.kind}:${unlock.id}`
				listed.set(key, [...(listed.get(key) ?? []), tech.id])
			}
		}
		let rows = 0
		for (const [kind, table] of Object.entries(ROWS)) {
			for (const row of table) {
				if (row.prerequisites.length === 0) continue
				rows += 1
				expect([...(listed.get(`${kind}:${row.id}`) ?? [])].sort(), `${kind}:${row.id}`).toEqual([...row.prerequisites].sort())
			}
		}
		expect(rows).toBe(listed.size)
	})

	it("makes a row available exactly when its last missing tech is researched", () => {
		const state = fresh()
		for (const tech of TABLE.techs) {
			for (const unlock of tech.unlocks) {
				const row = ROWS[unlock.kind].find((candidate) => candidate.id === unlock.id)!
				withTechs({ state, without: [tech.id] })
				expect(PREREQUISITES.met({ state, empire: 0, techs: row.prerequisites })).toBe(false)
				state.techs[0]!.push(tech.id)
				expect(PREREQUISITES.met({ state, empire: 0, techs: row.prerequisites })).toBe(true)
			}
		}
	})

	it("gates districts, zone slots, buildings and the capital tier commands on their techs", () => {
		const state = fresh()
		const colony = state.colonies[0]!
		for (const [district, tech] of [
			["mining", "mechanized-mining"],
			["generator", "power-plant-1"],
			["farming", "industrial-farming"],
		] as const) {
			const command = { kind: "queue-district", empire: 0, colony: 0, district } as const
			withTechs({ state, without: [tech] })
			expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
			withTechs({ state, without: [] })
			expect(COMMANDS.validate({ state, command })).not.toEqual({ accepted: false, reason: "missing-tech" })
		}
		const holo = { kind: "queue-building", empire: 0, colony: 0, slot: "government", building: "holo-theatres" } as const
		withTechs({ state, without: ["holo-entertainment"] })
		expect(COMMANDS.validate({ state, command: holo })).toEqual({ accepted: false, reason: "missing-tech" })
		withTechs({ state, without: [] })
		expect(COMMANDS.validate({ state, command: holo })).not.toEqual({ accepted: false, reason: "missing-tech" })
		colony.capitalTier = 0
		withTechs({ state, without: ["planetary-government"] })
		expect(COMMANDS.validate({ state, command: { kind: "upgrade-capital", empire: 0, colony: 0 } })).toEqual({
			accepted: false,
			reason: "missing-tech",
		})
		withTechs({ state, without: [] })
		expect(COMMANDS.validate({ state, command: { kind: "upgrade-capital", empire: 0, colony: 0 } })).not.toEqual({
			accepted: false,
			reason: "missing-tech",
		})
		colony.capitalTier = 1
		withTechs({ state, without: ["mineral-purification-1"] })
		expect(ZONES.slotOpen({ state, colony, slot: "minerals" })).toBe(false)
		withTechs({ state, without: [] })
		expect(ZONES.slotOpen({ state, colony, slot: "minerals" })).toBe(true)
	})

	it("changes the modifier sum by exactly a researched tech's mapped values", () => {
		const state = fresh()
		let checked = 0
		for (const tech of TABLE.techs) {
			if (tech.modifiers.length === 0) continue
			state.techs[0] = []
			const before = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } }) as Record<string, number>
			state.techs[0] = [tech.id]
			const after = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } }) as Record<string, number>
			const expected = TABLES.sumModifiers(tech.modifiers)
			for (const [key, value] of Object.entries(expected)) {
				expect((after[key] ?? 0) - (before[key] ?? 0), `${tech.id} ${key}`).toBeCloseTo(value, 9)
			}
			checked += 1
		}
		expect(checked).toBe(TABLE.techs.filter((tech) => tech.modifiers.length > 0).length)
		expect(TREE.techs.length).toBe(TABLE.techs.length)
	})
})
