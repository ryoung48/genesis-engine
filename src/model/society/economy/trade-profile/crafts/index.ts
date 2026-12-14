import { GOODS } from "@/model/society/economy/goods"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import type {
	BestRecipeParams,
	CraftPick,
	Crafts,
	CraftsParams,
	PickParams,
	RecipeChoice,
} from "@/model/society/economy/trade-profile/crafts/types"
import { SUPPLY } from "@/model/society/economy/trade-profile/supply"

const MAX_SLOTS = SETTLEMENT_TIER.maxSlots

// Each neighbour already making a good halves its score: a design value that
// makes neighbours specialise without banning a common craft
// (docs/terrestrial/economy/trade-profiles.md#crafts).
const SHARED_CRAFT_FACTOR = 0.5

const MADE = GOODS.all.filter((good) => good.recipes.length > 0)

function bestRecipe({
	state,
	province,
	good,
	techLevel,
	coastal,
}: BestRecipeParams): RecipeChoice {
	const spec = GOODS.all[good]
	const best: RecipeChoice = { recipe: -1, locality: 0, own: 0 }
	if (spec.minTechLevel > techLevel || (spec.coastal && !coastal)) return best
	spec.recipes.forEach((ingredients, recipe) => {
		if (spec.recipeTechLevel[recipe] > techLevel) return
		let locality = 1
		let own = 0
		for (const ingredient of ingredients) {
			const source = SUPPLY.source({ state, province, good: ingredient })
			if (source.scope === "none") return
			if (source.scope === "own") own++
			locality *= source.weight
		}
		if (
			locality > best.locality ||
			(locality === best.locality && own > best.own)
		) {
			best.recipe = recipe
			best.locality = locality
			best.own = own
		}
	})
	return best
}

function pick({ params, index, made, owned }: PickParams): CraftPick {
	const { state, settlements, techLevel, coastal, neighbours, neighbourCount } =
		params
	const G = GOODS.all.length
	const province = settlements[index]
	let best: CraftPick = { good: -1, recipe: -1 }
	let bestScore = 0
	let bestOwn = -1
	for (const spec of MADE) {
		const g = spec.index
		if (owned[g]) continue
		const choice = bestRecipe({
			state,
			province,
			good: g,
			techLevel: techLevel[province],
			coastal: coastal[province] === 1,
		})
		if (choice.recipe < 0) continue
		let shared = 0
		for (let k = 0; k < neighbourCount; k++) {
			const neighbour = neighbours[index * neighbourCount + k]
			if (neighbour >= 0 && made[neighbour * G + g]) shared++
		}
		const score = choice.locality * SHARED_CRAFT_FACTOR ** shared
		const better =
			score > bestScore ||
			(score === bestScore &&
				score > 0 &&
				(choice.own > bestOwn ||
					(choice.own === bestOwn && spec.value > GOODS.all[best.good].value)))
		if (!better) continue
		best = { good: g, recipe: choice.recipe }
		bestScore = score
		bestOwn = choice.own
	}
	return best
}

function assign(params: CraftsParams): Crafts {
	const { state, settlements, slots } = params
	const G = GOODS.all.length
	const P = state.graph.count
	const made = new Uint8Array(P * G)
	const crafts: Crafts = {
		good: new Int16Array(P * MAX_SLOTS).fill(-1),
		recipe: new Int8Array(P * MAX_SLOTS).fill(-1),
	}
	for (let s = 0; s < MAX_SLOTS; s++) {
		const added = new Map<number, number[]>()
		settlements.forEach((province, index) => {
			if (s >= slots[province]) return
			const choice = pick({
				params,
				index,
				made,
				owned: made.subarray(province * G, (province + 1) * G),
			})
			if (choice.good < 0) return
			crafts.good[province * MAX_SLOTS + s] = choice.good
			crafts.recipe[province * MAX_SLOTS + s] = choice.recipe
			made[province * G + choice.good] = 1
			if (!state.exporter[province * G + choice.good])
				added.set(choice.good, [...(added.get(choice.good) ?? []), province])
			state.exporter[province * G + choice.good] = 1
		})
		for (const [good, provinces] of added)
			SUPPLY.extend({ state, good, provinces })
	}
	return crafts
}

export const CRAFTS = { assign, maxSlots: MAX_SLOTS }
