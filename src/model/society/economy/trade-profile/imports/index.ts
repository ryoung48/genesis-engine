import { GOODS } from "@/model/society/economy/goods"
import type { NeedCategory } from "@/model/society/economy/goods/types"
import { CRAFTS } from "@/model/society/economy/trade-profile/crafts"
import type {
	AddImportParams,
	BestSourceParams,
	ImportEntry,
	ImportsParams,
	SettlementImportsParams,
} from "@/model/society/economy/trade-profile/imports/types"
import { SUPPLY } from "@/model/society/economy/trade-profile/supply"

const FOOD = GOODS.categories.indexOf("food")
const LUXURY = GOODS.categories.indexOf("luxury")
const NEEDS: readonly NeedCategory[] = ["utilities", "construction", "military"]
const NEED_CATEGORIES = NEEDS.map((name) => GOODS.categories.indexOf(name))

// Allen et al. (2011)'s bare-bones basket is a cereal plus a pulse: grain and
// legumes are what a town that outgrows its land buys first.
const BULK_STAPLES = ["grain", "legumes"].map((key) =>
	GOODS.all.findIndex((good) => good.key === key),
)

// One more luxury import per tier step (village to metropolis): a design value
// for a larger, more varied elite.
const LUXURY_IMPORTS = [0, 1, 2, 3]

function isStaple(good: number): boolean {
	const spec = GOODS.all[good]
	return (
		spec.recipes.length === 0 &&
		spec.coverage[FOOD] > 0 &&
		spec.coverage[LUXURY] === 0
	)
}

const STAPLES = GOODS.all.filter((good) => isStaple(good.index))

function add({ state, province, good, reason, into }: AddImportParams): void {
	const source = SUPPLY.source({ state, province, good })
	if (source.scope === "own" || source.scope === "none") return
	into.push({
		good,
		reason,
		partner: source.partner,
		scope: source.scope,
		decimas: source.decimas,
	})
}

function bestSource({
	state,
	province,
	candidates,
	score,
}: BestSourceParams): number {
	let best = -1
	let bestScore = 0
	for (const good of candidates) {
		const source = SUPPLY.source({ state, province, good })
		if (source.scope === "own" || source.scope === "none") continue
		const value = source.weight * score(good)
		if (value > bestScore) {
			best = good
			bestScore = value
		}
	}
	return best
}

function settlementImports({
	params,
	province,
}: SettlementImportsParams): ImportEntry[] {
	const { state, tier, foodImporter, techLevel, crafts } = params
	const G = GOODS.all.length
	const tl = techLevel[province]
	const exports = (good: number) => state.exporter[province * G + good] === 1
	const entries: ImportEntry[] = []
	const imported = new Set<number>()
	const take = ({ good, reason }: Pick<ImportEntry, "good" | "reason">) => {
		if (good < 0 || imported.has(good) || exports(good)) return
		const before = entries.length
		add({ state, province, good, reason, into: entries })
		if (entries.length > before) imported.add(good)
	}

	if (foodImporter[province]) {
		let food = bestSource({
			state,
			province,
			candidates: BULK_STAPLES,
			score: () => 1,
		})
		if (food < 0)
			food = bestSource({
				state,
				province,
				candidates: STAPLES.map((good) => good.index),
				score: () => 1,
			})
		take({ good: food, reason: "food" })
	}

	for (const category of NEED_CATEGORIES) {
		const covers = (good: number) =>
			GOODS.all[good].coverage[category] > 0 &&
			GOODS.all[good].minTechLevel <= tl
		if (GOODS.all.some((good) => covers(good.index) && exports(good.index)))
			continue
		if ([...imported].some(covers)) continue
		take({
			good: bestSource({
				state,
				province,
				candidates: GOODS.all
					.filter((good) => covers(good.index))
					.map((good) => good.index),
				score: (good) => GOODS.all[good].coverage[category],
			}),
			reason: "need",
		})
	}

	const luxuries = GOODS.all
		.filter(
			(good) =>
				good.tasteUrban > 0 &&
				good.minTechLevel <= tl &&
				!exports(good.index) &&
				!imported.has(good.index),
		)
		.map((good) => ({
			good: good.index,
			score:
				good.tasteUrban *
				SUPPLY.source({ state, province, good: good.index }).weight,
		}))
		.filter((entry) => entry.score > 0)
		.sort((a, b) => b.score - a.score || a.good - b.good)
		.slice(0, LUXURY_IMPORTS[tier[province]])
	for (const { good } of luxuries) take({ good, reason: "luxury" })

	for (let s = 0; s < CRAFTS.maxSlots; s++) {
		const good = crafts.good[province * CRAFTS.maxSlots + s]
		if (good < 0) continue
		const recipe =
			GOODS.all[good].recipes[crafts.recipe[province * CRAFTS.maxSlots + s]]
		for (const ingredient of recipe)
			take({ good: ingredient, reason: "ingredient" })
	}
	return entries
}

function assign(params: ImportsParams): ImportEntry[][] {
	const result: ImportEntry[][] = Array.from(
		{ length: params.state.graph.count },
		(): ImportEntry[] => [],
	)
	for (const province of params.settlements)
		result[province] = settlementImports({ params, province })
	return result
}

export const IMPORTS = { assign, isStaple, bulkStaples: BULK_STAPLES }
