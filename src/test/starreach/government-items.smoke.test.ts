import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { PANELS } from "@/model/starreach/panels"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { describe, expect, it } from "vitest"
import type { Species } from "@/model/starreach/species/types"
import { CELLS } from "@/model/starreach/panels/cells"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"
import { phenotypeInfo } from "@/ui/starreach/reports/species"
import { phenotypeIcons } from "@/ui/starreach/reports/ReportIcon"
import { identity } from "@/ui/starreach/reports/government"

describe("government tooltip coverage", () => {
	it("provides names, artwork and descriptions for every imported entry", () => {
		const names = TABLES.governmentNames()
		for (const [kind, rows, labels] of [
			["ethic", TABLES.ethics().ethics, names.ethics],
			["civic", TABLES.civics().civics, names.civics],
			["authority", TABLES.authorities().authorities, names.authorities],
			["origin", TABLES.origins().origins, names.origins],
		] as const) {
			for (const row of rows) {
				const name = labels[row.id]!
				expect(name, row.id).toBeTruthy()
				const effects = TABLES.sumModifiers(row.modifiers)
				const info = identity({ kind, id: row.id, name, effects, start: "start" in row ? row.start : [] })
				expect(info?.path, name).toMatch(/^M/)
				expect(info?.description, name).toBeTruthy()
				expect(info?.effects, name).toHaveLength(Object.values(effects).filter(Boolean).length)
			}
		}
	})

	it("retains fanatic strength and distinguishes flat from percentage bonuses", () => {
		const info = identity(CELLS.ethicCell(["fanatic-open"]).items![0]!)!
		expect(info.fanatic).toBe(true)
		expect(info.effects.some((line) => line.startsWith("+2 "))).toBe(true)
		expect(info.effects.some((line) => line.startsWith("+20%"))).toBe(true)
	})

	it("separates unmapped authority modifiers from active modifiers", () => {
		const effects = TABLES.sumModifiers(TABLES.authorities().authorities.find((row) => row.id === "machine-mind")!.modifiers)
		const info = identity({ kind: "authority", id: "machine-mind", name: "Machine Intelligence", start: [], effects })!
		expect(effects).toMatchObject({ "assembly-points": 1, "colony-development-speed": 0.25 })
		expect(info.effects).toContain("+25% colony development speed")
		expect(info.effects).toContain("+1 monthly pop assembly")
	})
})

describe("species trait tooltips", () => {
	it("marks drawbacks without penalizing bonuses that reduce upkeep", () => {
		const items = CELLS.traitCell(["weak", "unplugged-cybernetic-negatives-1", "conservational", "lithoid"]).items!
		expect(items.map((item) => identity(item)?.negative)).toEqual([true, true, false, false])
	})

	it("shows base upkeep for every species class and keeps climate preference free", () => {
		for (const row of TABLES.speciesTraits().classes) {
			const entry: Species = { name: "Test", speciesClass: row.id, appearance: "", archetype: row.archetype, idealClass: "glacial", traits: [], parents: [], form: "natural" }
			const info = phenotypeInfo(CELLS.speciesName(entry))!
			expect(info.pops).toBe(100)
			expect(info.upkeep).toBe(row.id === "infernal" ? "0.25 Alloys" : row.archetype === "biological" ? "1 Food" : row.archetype === "lithoid" ? "1 Minerals" : "1 Energy Credits")
			const preference = CELLS.speciesName(entry).items!.filter((item) => item.kind === "preference")[0]!
			expect(preference.kind).toBe("preference")
			expect(identity(preference)?.cost).toBe("")
			expect(identity(preference)?.effects.length).toBeGreaterThan(0)
		}
	})

	it("rolls the syncretic secondary species as its own Serviles species", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: "syncretic-a", shape: "spiral_2", forced: [{ empire: 1, archetype: "biological", ethicWeights: { egalitarian: 1 }, authority: "democratic", civic: "meritocracy", origin: "syncretic-evolution" }] })
		const proles = state.species[state.rights.find((rights) => rights.empire === 1 && rights.species !== 1 && rights.citizenship === "slave")!.species]!
		expect(proles.name).not.toBe("Syncretic Proles")
		expect(state.species.filter((entry) => entry.name === proles.name)).toHaveLength(1)
		expect(TABLES.speciesText().prefixes.some((prefix) => proles.name.startsWith(prefix))).toBe(true)
		expect(proles.traits).toContain("syncretic-proles")
		expect(proles.idealClass).toBe(state.species[1]!.idealClass)
		expect(proles.traits).not.toEqual([...state.species[1]!.traits, "syncretic-proles"])
		expect(SPECIES.validate({ species: proles }).valid).toBe(true)
		expect(CELLS.speciesName(proles).items!.find((item) => item.id === "syncretic-proles")!.name).toBe("Serviles")
	})

	it("uses localized species class names", () => {
		const names = ["infernal", "robot", "avian"].map((speciesClass) => CELLS.speciesName({
			name: "Aelani", speciesClass, appearance: "", archetype: "biological", idealClass: "", traits: [], parents: [], form: "natural",
		}))
		expect(names.map((cell) => cell.text)).toEqual(["Aelani (Thermophile)", "Aelani (Mechanical)", "Aelani (Avian)"])
		expect(names.map((cell) => cell.phenotype)).toEqual(["infernal", "robot", "avian"])
		const ids = TABLES.speciesTraits().classes.map((row) => row.id)
		expect(ids).not.toContain("biogenesis")
		expect(Object.keys(phenotypeIcons).sort()).toEqual(ids.sort())
		expect(new Set(Object.values(phenotypeIcons)).size).toBe(ids.length)
	})

	it("covers every imported trait and the Infernal transformation", () => {
		for (const id of [...TABLES.speciesTraits().traits.map((row) => row.id), "infernal"]) {
			const item = CELLS.traitCell([id]).items![0]!
			const info = identity(item)!
			expect(info?.path, id).toMatch(/^M/)
			expect(info?.description, id).toBeTruthy()
			expect(item.name, id).toMatch(/^[A-Z]/)
			if (id !== "infernal") expect(info.effects.length, id).toBeGreaterThan(0)
		}
	})

	it("distinguishes flat, percentage, conditional and unmapped modifiers", () => {
		const [skill, aquatic, volcanic] = CELLS.traitCell(["spatial-mastery", "aquatic", "pyroclastic"]).items!.map(identity)
		expect(skill?.effects).toContain("+1 leader skill")
		expect(skill?.omitted).toContain("+15% leader selection weight")
		expect(aquatic?.effects[0]).toMatch(/^\+20%/)
		expect(aquatic?.omitted).toContain("Additional conditional effects")
		expect(volcanic?.effects).toContain("+10% population growth on volcanic worlds")
		expect(CELLS.traitCell([]).text).toBe("None")
	})
})

it("keeps leader profiles consistent between the roster and government overview", () => {
	REGISTRY.installAll()
	try {
		const state = STARREACH_GENERATION.create({ seed: "leader-profile", shape: "spiral_2" })
		const view = PANELS.of({ state, panel: "empire", empire: 0, subject: 0 })
		expect(view.sections.map((section) => section.heading)).not.toContain("Research")
		expect(view.sections.map((section) => section.heading)).not.toContain("Leaders")
		const rows = view.sections[0]!.rows.find((row) => row.cells[0]!.text === "Leaders")!.cells[1]!.leaders!
		const roster = state.leaders[0]!.roster
		expect(rows).toHaveLength(roster.filter((leader) => !leader.isRuler).length)
		expect(rows.findIndex((profile) => profile.isHeir)).toBeLessThanOrEqual(0)
		expect(view.sections[0]!.rows.some((row) => row.cells[0]!.text === "Heir")).toBe(false)
		expect(view.sections[0]!.rows.some((row) => row.cells[0]!.text === "Next election or term end")).toBe(state.governments[0]!.termEndsDay >= 0)
		for (const leader of roster) {
			const profile = leader.isRuler ? view.sections[0]!.rows.find((row) => row.cells[0]!.text === "Ruler")!.cells[1]!.leaders![0]! : rows.find((row) => row.name === leader.name)!
			expect(profile.role).toBe(leader.class)
			expect(profile).not.toHaveProperty("gender")
			expect(profile.name).toBe(leader.name)
			expect(profile.age).toBe(Math.floor(PROGRESSION.age({ state, leader })))
			expect(profile.traits).toHaveLength(leader.traits.length)
		}
	} finally {
		REGISTRY.install({ domains: [] })
	}
})
