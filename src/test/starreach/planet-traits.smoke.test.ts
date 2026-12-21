import { expect, it } from "vitest"
import { planetTraits } from "@/ui/starreach/reports/traits"

it("distinguishes upside, downside, tradeoffs, blockers and unscored features", () => {
	const sections = planetTraits({
		features: [
			"docile-fauna",
			"bleak",
			"dangerous-wildlife",
			"high-gravity",
			"ancient-factory",
		],
		blockers: ["bomb-crater"],
		deposits: ["geothermal-vent"],
	})
	expect(sections.map((section) => section.label)).toEqual([
		"Surface deposits",
		"Planet modifiers",
		"Blockers",
	])
	const traits = sections[1]!.rows
	expect(traits.map((trait) => trait.tone)).toEqual([
		"Benefit",
		"Drawback",
		"Mixed",
		"Mixed",
		"Other",
	])
	expect(
		traits[3]!.effects.find((effect) => effect.text.includes("building cost"))!
			.sign,
	).toBeLessThan(0)
	expect(sections[2]!.rows[0]!.tone).toBe("Blocker")
	expect(sections[0]!.rows[0]!.tone).toBe("Deposit")
	expect(sections[0]!.rows[0]!.effects[0]!.text).toBe("+3 generator districts")
})
