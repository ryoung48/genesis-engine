import { FLAGS } from "@/model/starreach/flags"
import type { CountParams, ObjectiveParams, TraditionCountParams } from "@/model/starreach/shroud/objectives/types"

const PREFIX = "po:"
const COUNTED = [
	"claim-system",
	"construct-outpost",
	"establish-colony",
	"grow-pop",
	"build-building",
	"construct-district",
	"build-army",
	"conquer-planet",
	"conquer-system",
	"declare-war",
	"pick-tradition",
	"change-policy",
	"activate-relic",
	"kill-pop",
	"ascend-planet",
]
const TRADITION_PAIRS: Record<string, string[]> = {
	"pick-supremacy-or-enmity-tradition": ["supremacy", "enmity"],
	"pick-diplomacy-or-politics-tradition": ["diplomacy", "politics"],
	"pick-mercantile-or-domination-tradition": ["mercantile", "domination"],
	"pick-logistics-or-domination-tradition": ["logistics", "domination"],
	"pick-adaptability-or-expansion-tradition": ["adaptability", "expansion"],
	"pick-versatility-or-expansion-tradition": ["versatility", "expansion"],
}
const SUPPORTED = new Set([...COUNTED, ...Object.keys(TRADITION_PAIRS)])

function supported({ objective }: { objective: string }): boolean {
	return SUPPORTED.has(objective)
}

function stat({ state, empire, objective }: ObjectiveParams): number {
	return FLAGS.value({ state, empire, flag: `${PREFIX}${objective}` })
}

function count({ state, empire, objective, amount }: CountParams): void {
	if (amount > 0) FLAGS.add({ state, empire, flag: `${PREFIX}${objective}`, amount })
}

function tradition({ state, empire, tree }: TraditionCountParams): void {
	count({ state, empire, objective: "pick-tradition", amount: 1 })
	for (const [objective, trees] of Object.entries(TRADITION_PAIRS)) if (trees.includes(tree)) count({ state, empire, objective, amount: 1 })
}

export const SHROUD_OBJECTIVES = { supported, stat, count, tradition }
