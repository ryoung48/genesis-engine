import type { ExplainLine, ModifierSet } from "@/model/starreach/modifiers/types"
import type { AreaTierCountParams, ItemizeParams, TechIdParams, TierCountParams } from "@/model/starreach/research/tree/types"
import { TABLES } from "@/model/starreach/tables"
import type { Repeatable, Tech, TierRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.technology()
const TECHS = new Map<string, Tech>(TABLE.techs.map((tech) => [tech.id, tech]))
const REPEATABLES = new Map<string, Repeatable>(TABLE.repeatables.map((row) => [row.id, row]))
const TIERS = new Map<number, TierRow>(TABLE.tiers.map((row) => [row.tier, row]))
const MODIFIERS_OF = new Map<string, ModifierSet>(
	[...TABLE.techs, ...TABLE.repeatables].map((row) => [row.id, TABLES.sumModifiers(row.modifiers) as ModifierSet]),
)
const START_TECHS = TABLE.techs.filter((tech) => tech.startTech)

function tech({ id }: TechIdParams): Tech | undefined {
	return TECHS.get(id)
}

function repeatable({ id }: TechIdParams): Repeatable | undefined {
	return REPEATABLES.get(id)
}

function tier(tierNumber: number): TierRow {
	return TIERS.get(tierNumber)!
}

function modifiers({ id }: TechIdParams): ModifierSet {
	return MODIFIERS_OF.get(id) ?? {}
}

function countOfTier({ researched, tier: tierNumber }: TierCountParams): number {
	let total = 0
	for (const id of researched) if (TECHS.get(id)?.tier === tierNumber) total += 1
	return total
}

function countInArea({ researched, area, tier: tierNumber }: AreaTierCountParams): number {
	let total = 0
	for (const id of researched) {
		const row = TECHS.get(id)
		if (row !== undefined && row.area === area && row.tier === tierNumber) total += 1
	}
	return total
}

const LABEL = "Technology"
const ITEMIZE_EPSILON = 1e-9

function itemize({ lines, techs, key }: ItemizeParams): ExplainLine[] {
	return lines.flatMap((line) => {
		if (line.source !== LABEL) return [line]
		const items = techs.flatMap((id) => {
			const value = (modifiers({ id }) as Record<string, number | undefined>)[key]
			return value ? [{ source: tech({ id })?.name ?? id, kind: "modifier" as const, value }] : []
		})
		const sum = items.reduce((total, item) => total + item.value, 0)
		return Math.abs(sum - line.value) <= ITEMIZE_EPSILON ? items : [line]
	})
}

export const TREE = {
	LABEL,
	itemize,
	constants: TABLE.constants[0],
	techs: TABLE.techs,
	repeatables: TABLE.repeatables,
	startTechs: START_TECHS,
	tech,
	repeatable,
	tier,
	modifiers,
	countOfTier,
	countInArea,
}
