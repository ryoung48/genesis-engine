import { writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { RNG } from "@/model/shared/random/rng"
import { GOVERNMENT } from "@/model/starreach/government"
import type { Government } from "@/model/starreach/government/types"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"

const STATS_FILE = "C:/Users/rayou/AppData/Local/Temp/claude/s/711205998770/scratchpad/government-stats.json"

const base: Government = {
	name: "",
	ethics: ["martial", "order", "open"],
	authority: "dynastic",
	civics: [],
	rulerId: -1,
	heirId: -1,
	termEndsDay: -1,
	nomadic: false,
}

function bump(map: Record<string, number>, key: string) {
	map[key] = (map[key] ?? 0) + 1
}

describe("starreach government", () => {
	it("validates ethics, authority and civics", () => {
		expect(GOVERNMENT.validate({ government: base, archetype: "biological", speciesClass: "humanoid" }).valid).toBe(true)
		const check = (patch: Partial<Government>) =>
			GOVERNMENT.validate({ government: { ...base, ...patch }, archetype: "biological", speciesClass: "humanoid" }).valid
		expect(check({ ethics: ["martial", "peaceful", "order"] })).toBe(false)
		expect(check({ ethics: ["martial", "order"] })).toBe(false)
		expect(check({ ethics: ["fanatic-martial", "fanatic-order"] })).toBe(false)
		expect(check({ ethics: ["fanatic-equality", "martial"], authority: "dynastic" })).toBe(false)
		expect(check({ authority: "hive" })).toBe(false)
		expect(check({ authority: "nope" })).toBe(false)
		expect(check({ civics: ["technocracy", "meritocracy", "mining-guilds"] })).toBe(false)
		expect(check({ civics: ["hive-one-mind"] })).toBe(false)
		expect(check({ ethics: ["collective"], authority: "hive", civics: ["hive-one-mind"] })).toBe(true)
		expect(
			GOVERNMENT.validate({
				government: { ...base, ethics: ["collective"], authority: "machine-mind" },
				archetype: "machine",
				speciesClass: "machine",
			}).valid,
		).toBe(true)
		expect(
			GOVERNMENT.validate({
				government: { ...base, ethics: ["collective"], authority: "machine-mind" },
				archetype: "biological",
				speciesClass: "humanoid",
			}).valid,
		).toBe(false)
	})

	it("rolls valid governments with the table weights", () => {
		const stats: Record<string, Record<string, number>> = { ethics: {}, authority: {}, civicCount: {}, names: {}, gestalt: {} }
		for (const archetype of ["biological", "machine"] as const) {
			const rng = RNG.createStringRng({ seed: `government-${archetype}` })
			for (let i = 0; i < 3000; i++) {
				const speciesClass = SPECIES.defaultClass({ archetype })
				const government = GOVERNMENT.roll({ rng, archetype, speciesClass })
				expect(GOVERNMENT.validate({ government, archetype, speciesClass }).reasons).toEqual([])
				if (government.ethics.includes("collective")) bump(stats.gestalt, archetype)
				if (archetype === "biological") {
					for (const id of government.ethics) bump(stats.ethics, id)
					bump(stats.authority, government.authority)
					bump(stats.civicCount, String(government.civics.length))
					bump(stats.names, government.name)
				}
			}
		}
		expect(stats.ethics["fanatic-martial"]).toBeGreaterThan(stats.ethics["fanatic-peaceful"] * 3)
		expect(stats.civicCount["2"]).toBeGreaterThan(0)
		expect(stats.authority.corporate).toBeGreaterThan(0)
		expect(stats.gestalt.biological / 3000).toBeGreaterThan(0.08)
		expect(stats.gestalt.biological / 3000).toBeLessThan(0.18)
		expect(stats.gestalt.machine / 3000).toBeGreaterThan(0.4)
		expect(stats.gestalt.machine / 3000).toBeLessThan(0.6)
		writeFileSync(STATS_FILE, JSON.stringify(stats, null, 1))
	})

	it("selects titles by civic, ethic and authority priority", () => {
		const empire = { ...base, origin: "default" }
		expect(GOVERNMENT.name(empire)).toBe("Star Empire")
		expect(GOVERNMENT.name({ ...empire, ethics: ["fanatic-devout", "order"], civics: ["imperial-cult"] })).toBe("Divine Empire")
		expect(GOVERNMENT.name({ ...empire, ethics: ["open", "fanatic-equality"], authority: "elected" })).toBe("Representative Democracy")
		expect(GOVERNMENT.name({ ...empire, ethics: ["collective"], authority: "machine-mind", civics: ["machine-assimilator"] })).toBe("Catalog Index")
	})

	it("covers all supported names and preserves scoped effects", () => {
		const names = TABLES.governmentNames()
		for (const row of TABLES.civics().civics) expect(names.civics[row.id]).toBeTruthy()
		for (const row of TABLES.ethics().ethics) expect(names.ethics[row.id]).toBeTruthy()
		for (const row of TABLES.authorities().authorities) expect(names.authorities[row.id]).toBeTruthy()
		expect(names.civics["machine-assimilator"]).toBe("Driven Assimilator")
		expect(names.ethics["fanatic-order"]).toBe("Fanatic Authoritarian")
		expect(names.resources["void-ore"]).toBe("Zro")
		const materialist = GOVERNMENT.modifiers({government: {...base,ethics:["rational"]}})
		expect(materialist["robot-upkeep"]).toBe(-0.1)
		expect(materialist["pop-upkeep"]).toBeUndefined()
		const spiritualist = GOVERNMENT.modifiers({government: {...base,ethics:["fanatic-devout"],authority:"council",civics:["cutthroat-politics"]}})
		expect(spiritualist["edict-cost"]).toBe(-0.2)
		expect(spiritualist["edict-upkeep"]).toBeCloseTo(-0.4)
		expect(spiritualist["councilor-skill"]).toBe(2)
	})

	it("sums ethic, authority and civic modifiers", () => {
		const total = GOVERNMENT.modifiers({
			government: { ...base, ethics: ["fanatic-martial", "order"], authority: "autocrat" },
		}) as Record<string, number>
		expect(total["ship-fire-rate"]).toBeCloseTo(0.2)
		expect(total["leader-pool"]).toBe(-1)
	})
})
