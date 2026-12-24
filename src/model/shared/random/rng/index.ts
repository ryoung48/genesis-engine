import type {
	CreateRngParams,
	CreateSourceRngParams,
	CreateStringRngParams,
	WeightedIndexParams,
} from "@/model/shared/random/rng/types"

export type WeightedValue<T> = { v: T; w: number }

export interface SharedRng {
	random(): number
	uniform(min?: number, max?: number): number
	randint(a: number, b: number): number
	choice<T>(arr: readonly T[]): T
	weightedChoice<T>(arr: readonly WeightedValue<T>[]): T | undefined
	weightedIndex(params: WeightedIndexParams): number
	shuffle<T>(arr: readonly T[]): T[]
	sample<T>(arr: readonly T[], count: number): T[]
	weightedSample<T>(
		arr: readonly WeightedValue<T>[],
		count: number,
		unique?: boolean,
	): T[]
}

function seedStringToNumber(seed: string): number {
	const normalized = seed.trim().toLowerCase()
	if (/^[0-9a-z]+$/.test(normalized)) {
		const parsed = Number.parseInt(normalized, 36)
		if (Number.isFinite(parsed) && parsed !== 0) return parsed
	}

	let hash = 2166136261
	for (let i = 0; i < seed.length; i++) {
		hash ^= seed.charCodeAt(i)
		hash = Math.imul(hash, 16777619)
	}
	return Math.abs(hash) || 1
}

function makeRng(seed: number): () => number {
	let s = (Math.abs(Math.floor(seed * 9301 + 49297)) % 2147483646) + 1
	return () => {
		// Same result as (s * 16807) % 2147483647, which is slow on a product
		// this large. The product stays exact and the quotient small enough that
		// rounding can't move its floor.
		const product = s * 16807
		s = product - Math.floor(product / 2147483647) * 2147483647
		return (s - 1) / 2147483646
	}
}

function makeRandInt(seed: number): (n: number) => number {
	const r = makeRng(seed)
	return (n: number) => Math.floor(r() * n)
}

// A class because generation makes several of these per world: methods shared
// through the prototype make each one far cheaper than a closure per method.
// They draw from next rather than random(), so a test that replaces random on
// an instance leaves the others alone.
class SourceRng implements SharedRng {
	private readonly next: () => number
	private readonly nonPositiveWeightBehavior: CreateSourceRngParams["nonPositiveWeightBehavior"]

	constructor({ random, nonPositiveWeightBehavior }: CreateSourceRngParams) {
		this.next = random
		this.nonPositiveWeightBehavior = nonPositiveWeightBehavior
	}

	random(): number {
		return this.next()
	}

	uniform(min = 0, max = 1): number {
		return this.next() * (max - min) + min
	}

	randint(a: number, b: number): number {
		return a + Math.floor(this.next() * (Math.floor(b) - Math.ceil(a) + 1))
	}

	choice<T>(arr: readonly T[]): T {
		return arr[this.randint(0, Math.max(0, arr.length - 1))] as T
	}

	weightedIndex({ length, weightAt }: WeightedIndexParams): number {
		let total = 0
		for (let i = 0; i < length; i++) total += weightAt(i)
		if (total <= 0)
			return this.nonPositiveWeightBehavior === "first" && length > 0 ? 0 : -1

		let roll = this.uniform(0, total)
		for (let i = 0; i < length; i++) {
			roll -= weightAt(i)
			if (roll <= 0) return i
		}
		return length - 1
	}

	weightedChoice<T>(arr: readonly WeightedValue<T>[]): T | undefined {
		const index = this.weightedIndex({
			length: arr.length,
			weightAt: (i) => arr[i]!.w,
		})
		return index < 0 ? undefined : arr[index]!.v
	}

	shuffle<T>(arr: readonly T[]): T[] {
		const result = [...arr]
		for (let i = result.length - 1; i > 0; i--) {
			const j = this.randint(0, i)
			const tmp = result[i]
			result[i] = result[j]
			result[j] = tmp
		}
		return result
	}

	sample<T>(arr: readonly T[], count: number): T[] {
		return this.shuffle(arr).slice(0, count)
	}

	weightedSample<T>(
		arr: readonly WeightedValue<T>[],
		count: number,
		unique = true,
	): T[] {
		let items = [...arr]
		const selected: T[] = []
		let remaining = count

		while (remaining-- > 0 && items.length > 0) {
			const chosen = this.weightedChoice(items)
			if (chosen === undefined) break
			selected.push(chosen)
			if (unique) items = items.filter((entry) => entry.v !== chosen)
		}

		return selected
	}
}

function fromSource(params: CreateSourceRngParams): SharedRng {
	return new SourceRng(params)
}

function createRng({ seed, options = {} }: CreateRngParams): SharedRng {
	return fromSource({
		random: makeRng(seed),
		nonPositiveWeightBehavior: options.nonPositiveWeightBehavior ?? "undefined",
	})
}

function createStringRng({ seed, options }: CreateStringRngParams): SharedRng {
	return createRng({ seed: seedStringToNumber(seed), options })
}

export const RNG = {
	fromSource,
	seedStringToNumber,
	makeRng,
	makeRandInt,
	createRng,
	createStringRng,
}
