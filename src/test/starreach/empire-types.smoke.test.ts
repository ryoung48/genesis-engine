import { writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { RNG } from "@/model/shared/random/rng"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GOVERNMENT } from "@/model/starreach/government"
import { SPECIES } from "@/model/starreach/species"

const STATS_FILE = "C:/Users/rayou/AppData/Local/Temp/claude/s/711205998770/scratchpad/empire-types-stats.json"

describe("starreach empire types", () => {
	it("maps authorities to kinds", () => {
		expect(EMPIRE_TYPES.kind({ authority: "dynastic" })).toBe("regular")
		expect(EMPIRE_TYPES.kind({ authority: "corporate" })).toBe("megacorp")
		expect(EMPIRE_TYPES.kind({ authority: "hive" })).toBe("hive")
		expect(EMPIRE_TYPES.kind({ authority: "machine-mind" })).toBe("machine")
	})

	it("rolls a valid origin for each empire", () => {
		const rng = RNG.createStringRng({ seed: "empire-types" })
		const origins: Record<string, number> = {}
		const kinds: Record<string, number> = {}
		for (let i = 0; i < 1500; i++) {
			const archetype = i % 5 === 0 ? "machine" : "biological"
			const species = SPECIES.roll({ rng, archetype, extraPoints: 0, drawbacks: true })
			const government = GOVERNMENT.roll({ rng, archetype, speciesClass: species.speciesClass })
			const empireType = EMPIRE_TYPES.roll({ rng, species, government, taken: [], rejected: [] })
			expect(EMPIRE_TYPES.validate({ empireType, species, government }).reasons).toEqual([])
			expect(empireType.origin).not.toBe("overtuned")
			origins[empireType.origin] = (origins[empireType.origin] ?? 0) + 1
			kinds[empireType.kind] = (kinds[empireType.kind] ?? 0) + 1
			if (empireType.kind === "machine") expect(species.archetype).toBe("machine")
		}
		expect(origins.default).toBeGreaterThan(900)
		writeFileSync(STATS_FILE, JSON.stringify({ origins, kinds }, null, 1))
	})

	it("rejects a mismatched kind or invalid origin", () => {
		const rng = RNG.createStringRng({ seed: "empire-types-bad" })
		const species = SPECIES.roll({ rng, archetype: "biological", extraPoints: 0, drawbacks: true })
		const government = { ...GOVERNMENT.roll({ rng, archetype: "biological", speciesClass: species.speciesClass }), authority: "dynastic", ethics: ["martial", "order", "open"] }
		expect(EMPIRE_TYPES.validate({ empireType: { kind: "hive", origin: "default" }, species, government }).valid).toBe(false)
		expect(EMPIRE_TYPES.validate({ empireType: { kind: "regular", origin: "machine" }, species, government }).valid).toBe(false)
	})
})
