import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint" // M31
import { COLONY } from "@/model/starreach/colonies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { CostParams, FactorParams, SizeParams, SizeParts } from "@/model/starreach/research/cost/types"
import { REPEATABLES } from "@/model/starreach/research/repeatables"
import { TREE } from "@/model/starreach/research/tree"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TREE.constants
const SPRAWL_MODIFIER = TABLES.traditions().constants[0].planetAscensionSprawlModifier

function sizeParts({ state, empire }: SizeParams): SizeParts {
	const systems = new Set<number>()
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) systems.add(system)
	})
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const ascended = SPRAWL_MODIFIER * (1 + (mods["ascension-effect"] ?? 0))
	let colonies = 0
	let districts = 0
	let pops = 0
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		const share = Math.max(0, 1 + ascended * colony.ascensionTier)
		colonies += share
		systems.add(colony.system)
		districts += share * (colony.districts.city + colony.districts.generator + colony.districts.mining + colony.districts.farming)
		pops += share * COLONY.totalPops({ groups: colony.groups })
	}
	return {
		systems: CONSTANTS.empireSizeFromSystems * systems.size * Math.max(0, 1 + (mods["empire-size:systems"] ?? 0)),
		colonies: CONSTANTS.empireSizeFromColonies * colonies * Math.max(0, 1 + (mods["empire-size:colonies"] ?? 0)),
		districts: CONSTANTS.empireSizeFromDistricts * districts * Math.max(0, 1 + (mods["empire-size:districts"] ?? 0)),
		popsRaw: CONSTANTS.empireSizeFromPops * pops,
		popsMult: Math.max(0, 1 + (mods["empire-size:pops"] ?? 0)),
		mult: Math.max(0, 1 + (mods["empire-size"] ?? 0)),
	}
}

function empireSize({ state, empire }: SizeParams): number {
	const parts = sizeParts({ state, empire })
	const raw = parts.systems + parts.colonies + parts.districts + parts.popsRaw * parts.popsMult + BRANCH_OFFICE_FOOTPRINT.size({ state, empire }) // M31
	return raw * parts.mult
}

function explainSize({ state, empire }: SizeParams): ExplainLine[] {
	const parts = sizeParts({ state, empire })
	const scope = { kind: "empire", empire } as const
	const popLines = MODIFIERS.scale({
		lines: [{ source: "Pops", kind: "base", value: parts.popsRaw }],
		factors: MODIFIERS.explain({ state, scope, key: "empire-size:pops" }),
	})
	const raw: ExplainLine[] = [
		{ source: "Systems", kind: "base", value: parts.systems },
		{ source: "Colonies", kind: "base", value: parts.colonies },
		{ source: "Districts", kind: "base", value: parts.districts },
		...popLines,
	]
	return MODIFIERS.balance({ lines: MODIFIERS.scale({ lines: raw, factors: MODIFIERS.explain({ state, scope, key: "empire-size" }) }), total: empireSize({ state, empire }) })
}

function penalizedSize({ state, empire }: SizeParams): number {
	const size = empireSize({state,empire})
	const excess = Math.max(0, size - CONSTANTS.empireSizeBase)
	const mods = MODIFIERS.of({state,scope:{kind:"empire",empire}})
	return size + excess * Math.max(-1, mods["empire-size-penalty"] ?? 0)
}

function factor({ size, techCost }: FactorParams): number {
	const penalty = CONSTANTS.empireSizeTechCostPenalty * Math.max(0, size - CONSTANTS.empireSizeBase)
	return (1 + penalty) * Math.max(0, 1 + techCost)
}

function empireFactor({ state, empire }: SizeParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	return factor({ size: penalizedSize({ state, empire }), techCost: mods["tech-cost"] ?? 0 })
}

function of({ state, empire, id }: CostParams): number {
	const base = TREE.tech({ id })?.cost ?? REPEATABLES.baseCost({ id, level: REPEATABLES.level({ state, empire, id }) })
	return base * empireFactor({ state, empire })
}

export const COST = { empireFactor, empireSize, penalizedSize, explainSize, factor, of }
