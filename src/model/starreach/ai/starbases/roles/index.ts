import { AI_STARBASE_CONDITIONS } from "@/model/starreach/ai/starbases/conditions"
import type { EmpireParams } from "@/model/starreach/ai/starbases/types"
import type {
	AllowedParams,
	BaseParams,
	CachedType,
	CountParams,
	EmpireCountParams,
	RankedItem,
	RankParams,
	ResolverParams,
	RowParams,
	ScoredItem,
	SeedParams,
	TypeOf,
} from "@/model/starreach/ai/starbases/roles/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import type { Starbase, StarbaseCommand } from "@/model/starreach/starbases/types"
import { TABLES } from "@/model/starreach/tables"
import type { StarbaseTypeRow, StarbaseWeight } from "@/model/starreach/tables/types"

const TABLE = TABLES.starbases()
const TYPES: readonly StarbaseTypeRow[] = TABLE.starbaseTypes
const MODULE_WEIGHTS = new Map(TABLE.starbaseModules.map((row) => [row.id, row.aiWeight]))
const BUILDING_WEIGHT = 100
const MIN_ENERGY_INCOME = STARBASE_CATALOG.CONSTANTS.aiMinEnergyIncomeForModules
const RANDOM_EXTRA = STARBASE_CATALOG.CONSTANTS.aiRandomExtra
const RATIO_BELOW_MIN = 100

function planned({ starbase }: Pick<BaseParams, "starbase">): string[] {
	return AI_STARBASE_CONDITIONS.planned({ starbase })
}

function owned({ starbase, id }: CountParams): number {
	return planned({ starbase }).filter((module) => module === id).length
}

function typeWeight({ state, starbase, typeOf, row }: RowParams): number {
	const counted = row.weight.perModule.reduce((sum, entry) => sum + entry.mult * AI_STARBASE_CONDITIONS.moduleCount({ starbase, module: entry.module }), 0)
	return AI_STARBASE_CONDITIONS.weigh({ state, starbase, typeOf, weight: { base: row.weight.base + counted, modifiers: row.weight.modifiers } })
}

function passes({ state, starbase, typeOf, row }: RowParams): boolean {
	return starbase.level > 0 && AI_STARBASE_CONDITIONS.holds({ state, starbase, typeOf, condition: row.potential })
}

function resolver({ state }: Pick<BaseParams, "state">): TypeOf {
	const cache = new Map<Starbase, CachedType>()
	const resolving = new Set<Starbase>()
	const typeOf: TypeOf = (starbase) => {
		if (cache.has(starbase)) return cache.get(starbase)
		if (resolving.has(starbase)) return undefined
		resolving.add(starbase)
		let best: CachedType
		let bestWeight = 0
		for (const row of TYPES) {
			if (!passes({ state, starbase, typeOf, row })) continue
			const weight = typeWeight({ state, starbase, typeOf, row })
			if (weight > bestWeight) {
				best = row.id
				bestWeight = weight
			}
		}
		resolving.delete(starbase)
		cache.set(starbase, best)
		return best
	}
	return typeOf
}

function evaluate({ state, starbase, typeOf, weight }: ResolverParams & { weight: StarbaseWeight }): number {
	return AI_STARBASE_CONDITIONS.weigh({ state, starbase, typeOf, weight })
}

function byRatio({ state, starbase, typeOf }: ResolverParams): StarbaseTypeRow | undefined {
	const raised = STARBASE_RECORDS.ofEmpire({ state, empire: starbase.empire }).filter((base) => base.level > 0)
	let best: StarbaseTypeRow | undefined
	let bestGap = Number.NEGATIVE_INFINITY
	for (const row of TYPES) {
		if (!passes({ state, starbase, typeOf, row })) continue
		const have = raised.filter((base) => typeOf(base) === row.id).length
		const desired = evaluate({ state, starbase, typeOf, weight: row.ratio }) * (have < evaluate({ state, starbase, typeOf, weight: row.min }) ? RATIO_BELOW_MIN : 1)
		const gap = desired - have / raised.length
		if (gap > bestGap) {
			best = row
			bestGap = gap
		}
	}
	return best
}

function typeRowOf({ state, starbase, typeOf }: ResolverParams): StarbaseTypeRow | undefined {
	const known = typeOf(starbase)
	return known === undefined ? byRatio({ state, starbase, typeOf }) : TYPES.find((row) => row.id === known)
}

function scatter({ state, value }: { state: BaseParams["state"]; value: number }): number {
	return value * (1 + RANDOM_EXTRA * STATE.rng({ state }).random())
}

function rank({ state, items }: RankParams): RankedItem[] {
	const scored = items.map((entry) => ({ entry, value: scatter({ state, value: entry.priority }) }))
	return scored.sort((a, b) => b.value - a.value).map((row) => row.entry)
}

function empireCount({ state, empire, id }: EmpireCountParams): number {
	return STARBASE_RECORDS.ofEmpire({ state, empire }).filter((base) => planned({ starbase: base }).includes(id) || base.buildings.includes(id) || base.queue.some((order) => order.target === id)).length
}

function allowed({ state, starbase, row }: AllowedParams): boolean {
	if (row.aiEmpireMax > 0 && empireCount({ state, empire: starbase.empire, id: row.id }) >= row.aiEmpireMax) return false
	return Object.entries(row.aiMinModules).every(([id, count]) => owned({ starbase, id }) >= count)
}

function energyAllows({ state, empire }: EmpireParams): boolean {
	const { net, spent } = state.stockpiles[empire]!
	return net.energy + spent.energy >= MIN_ENERGY_INCOME
}

function scored({ state, starbase, row, typeOf }: SeedParams): ScoredItem[] {
	const base = { state, starbase, typeOf }
	const modules = energyAllows({ state, empire: starbase.empire })
		? row.modules.map((entry): ScoredItem => ({ kind: "module", id: entry.id, value: evaluate({ ...base, weight: entry.priority }) * evaluate({ ...base, weight: MODULE_WEIGHTS.get(entry.id)! }) }))
		: []
	const buildings = row.buildings
		.filter((entry) => allowed({ state, starbase, row: STARBASE_CATALOG.building({ id: entry.id })! }))
		.map((entry): ScoredItem => ({ kind: "building", id: entry.id, value: evaluate({ ...base, weight: entry.priority }) * BUILDING_WEIGHT }))
	return [...modules, ...buildings].filter((item) => item.value > 0)
}

function items({ state, starbase }: BaseParams): StarbaseCommand[] {
	const { empire, system } = starbase
	const typeOf = resolver({ state })
	const row = typeRowOf({ state, starbase, typeOf })
	if (row === undefined) return []
	return scored({ state, starbase, row, typeOf })
		.map((item) => ({ item, value: scatter({ state, value: item.value }) }))
		.sort((a, b) => b.value - a.value)
		.map(({ item }): StarbaseCommand => (item.kind === "module" ? { kind: "build-starbase-module", empire, system, module: item.id } : { kind: "build-starbase-building", empire, system, building: item.id }))
}

export const AI_STARBASE_ROLES = { items, rank, resolver, energyAllows }
