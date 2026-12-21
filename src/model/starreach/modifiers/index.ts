import type {
	BalanceParams,
	RemainderParams,
	ExplainLine,
	ExplainParams,
	MemoParams,
	MergeParams,
	NamedSource,
	ScaleParams,
	WalkParams,
	ModifierQuery,
	ModifierSet,
	AccumulateParams,
	RememberParams,
	StampedParams,
} from "@/model/starreach/modifiers/types"

let sources: NamedSource[] = []
let frozenCache: Map<string, ModifierSet> | undefined
let frozenMemo: Map<string, unknown> | undefined

function scopeKey({ scope }: ModifierQuery): string {
	switch (scope.kind) {
		case "empire":
			return `e${scope.empire}`
		case "colony":
			return `c${scope.colony}`
		case "fleet":
			return `f${scope.fleet}`
		case "area":
			return `a${scope.empire}:${scope.area}`
		case "group":
			return `g${scope.colony}:${scope.species}:${scope.ethic}`
	}
}

function remember({ key, compute }: RememberParams): ModifierSet {
	if (frozenCache === undefined) return compute()
	let found = frozenCache.get(key)
	if (found === undefined) {
		found = compute()
		frozenCache.set(key, found)
	}
	return found
}

function stamped({ cache, owner, stamp, compute }: StampedParams): ModifierSet {
	const found = cache.get(owner)
	if (found !== undefined && found.stamp.length === stamp.length && found.stamp.every((part, index) => part === stamp[index])) return found.value
	const value = compute()
	cache.set(owner, { stamp, value })
	return value
}

function memo<T>({ key, compute }: MemoParams<T>): T {
	if (frozenMemo === undefined) return compute()
	if (frozenMemo.has(key)) return frozenMemo.get(key) as T
	const value = compute()
	frozenMemo.set(key, value)
	return value
}

function frozen<T>(run: () => T): T {
	if (frozenCache !== undefined) return run()
	frozenCache = new Map()
	frozenMemo = new Map()
	try {
		return run()
	} finally {
		frozenCache = undefined
		frozenMemo = undefined
	}
}

function invalidate(): void {
	frozenCache?.clear()
	frozenMemo?.clear()
}

function of(query: ModifierQuery): ModifierSet {
	return remember({ key: scopeKey(query), compute: () => compute(query) })
}

function accumulate({ total, set }: AccumulateParams): void {
	for (const key in set) total[key] = (total[key] ?? 0) + (set[key] ?? 0)
}

function walk({ query, visit }: WalkParams): void {
	for (const { label, source } of sources) visit({ label, set: source(query) as Record<string, number | undefined> })
}

function compute(query: ModifierQuery): ModifierSet {
	const total: Record<string, number> = {}
	walk({ query, visit: ({ set }) => accumulate({ total, set }) })
	return total as ModifierSet
}

function explain({ state, scope, key }: ExplainParams): ExplainLine[] {
	const lines: ExplainLine[] = []
	walk({
		query: { state, scope },
		visit: ({ label, set }) => {
			const value = set[key]
			if (value !== undefined && value !== 0) lines.push({ source: label, kind: "modifier", value })
		},
	})
	return lines
}

const BALANCE_EPSILON = 1e-9

function sumOf(lines: readonly ExplainLine[]): number {
	let total = 0
	for (const line of lines) total += line.value
	return total
}

function remainder({ lines, total, source, kind }: RemainderParams): ExplainLine[] {
	const gap = total - sumOf(lines)
	if (Math.abs(gap) <= BALANCE_EPSILON) return lines
	return [...lines, { source, kind, value: gap }]
}

function balance({ lines, total }: BalanceParams): ExplainLine[] {
	return remainder({ lines, total, source: "Limits", kind: "clamp" })
}

function catchUp({ lines, total }: BalanceParams): ExplainLine[] {
	return remainder({ lines, total, source: "Change since last month", kind: "term" })
}

function scale({ lines, factors }: ScaleParams): ExplainLine[] {
	const base = sumOf(lines)
	const scaled: ExplainLine[] = factors.map((line) => ({ ...line, value: base * line.value }))
	return balance({ lines: [...lines, ...scaled], total: base * Math.max(0, 1 + sumOf(factors)) })
}

function merge({ sets }: MergeParams): ModifierSet {
	const total: Record<string, number> = {}
	for (const set of sets) accumulate({ total, set: set as Record<string, number | undefined> })
	return total as ModifierSet
}

const GROUP_KEYS: ReadonlySet<string> = new Set([
	"influential-workforce",
	"resettlement-cost",
	"slave-happiness",
	"citizen-happiness",
	"pop-growth",
	"habitability",
	"habitability-ceil", // M43
	"habitability-floor",
	"housing-use",
	"pop-upkeep",
	"consumer-goods-upkeep",
	"trade-output",
	"unity-output",
	"happiness",
	"happiness:worker",
	"happiness:ruler",
	"happiness:specialist",
	"happiness:civilian",
	"amenities-use",
])

function isGroupKey(key: string): boolean {
	return key.startsWith("pop-output:") || key.startsWith("job-output:") || key.startsWith("job-upkeep:") || GROUP_KEYS.has(key)
}

function setSources(next: readonly NamedSource[]): void {
	sources = [...next]
}

export const MODIFIERS = {
	of,
	explain,
	balance,
	catchUp,
	scale,
	sumOf,
	remember,
	memo,
	stamped,
	frozen,
	invalidate,
	merge,
	isGroupKey,
	setSources,
}
