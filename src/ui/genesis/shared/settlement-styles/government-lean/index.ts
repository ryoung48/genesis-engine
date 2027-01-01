import { HASH } from "@/model/shared/random/hash"
import { LAND_SHARE } from "@/model/society/farming/land-share"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type {
	CustomsParams,
	HeritageCustoms,
	LeanParams,
	LeanRule,
	ShareParams,
} from "@/ui/genesis/shared/settlement-styles/government-lean/types"
import { STYLE_AFFINITY } from "@/ui/genesis/shared/settlement-styles/style-affinity"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** The first rule to take hold of a heritage decides, so the rarer customs come first. */
const RULES: readonly LeanRule[] = [
	{ custom: "herding", styles: ["yurt"], chance: 1 },
	{ custom: "theocracy", styles: ["domed", "tibetan"], chance: 0.75 },
	{ custom: "republic", styles: ["mediterranean"], chance: 0.75 },
	{
		custom: "tribal",
		styles: ["yurt", "lodge", "thatched", "arctic", "pueblo"],
		chance: 0.6,
	},
]
const ROLL_SALT = 5_309
const PICK_SALT = 2_087

/** Counts the herders of each heritage and those under each kind of rule; people without a state count as tribal. */
function customs({ world }: CustomsParams): HeritageCustoms[] {
	const { provinces, cultures, heritages, population, farming, nations } = world
	const tallies = Array.from({ length: heritages.count }, () => ({
		people: 0,
		herding: 0,
		tribal: 0,
		theocracy: 0,
		republic: 0,
	}))
	if (!population) return tallies
	const way = farming
		? FARMING_WAY_OF_LIFE.wayOfLife({
				farming,
				graph: provinces,
				year: population.startYear,
				leaderLevel: TECH_LEVEL.leaderOrDefault({
					target: world.params.targetTechLevel,
				}),
			})
		: null
	for (let p = 0; p < provinces.count; p++) {
		const tally = tallies[heritages.assignment[cultures.assignment[p]]]
		const people = population.population[p]
		if (!tally || !(people > 0)) continue
		tally.people += people
		if (way) tally.herding += people * way.herd[p]
		if (!nations?.governmentType) continue
		const family =
			nations.assignment[p] < 0
				? "tribal"
				: GOVERNMENT_CATALOG.familyOfIndex(nations.governmentType[p])
		if (family === "tribal" || family === "theocracy" || family === "republic")
			tally[family] += people
	}
	return tallies
}

/** How far a custom runs through a heritage, from 0 to 1. */
function share({ custom, tally }: ShareParams): number {
	if (!tally.people) return 0
	const held = tally[custom] / tally.people
	return custom === "herding"
		? Math.min(1, held / LAND_SHARE.pastoralFrom)
		: held
}

/** Turns some heritages to the styles that their way of life and rule favour. A region rolls once, so its peoples tend to turn together. */
function apply({
	world,
	graph,
	styles,
	regions,
}: LeanParams): SettlementStyle[] {
	const tallies = customs({ world })
	const { seed } = world.params
	return styles.map((style, heritage) => {
		const climate = graph.climates[heritage]
		if (!climate) return style
		const channel = regions[heritage]
		const roll = HASH.unit({ seed, channel, salt: ROLL_SALT })
		for (const { custom, styles: favoured, chance } of RULES) {
			if (roll >= chance * share({ custom, tally: tallies[heritage] })) continue
			const fitting = favoured.filter(
				(other) => STYLE_AFFINITY.fit({ style: other, climate }) >= 1,
			)
			if (!fitting.length) continue
			if (fitting.includes(style)) return style
			const pick = HASH.unit({ seed, channel, salt: PICK_SALT })
			return fitting[Math.floor(pick * fitting.length)]
		}
		return style
	})
}

export const GOVERNMENT_LEAN = { apply }
