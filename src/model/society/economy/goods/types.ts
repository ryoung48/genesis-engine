export type NeedCategory =
	| "food"
	| "utilities"
	| "construction"
	| "military"
	| "luxury"

export type GoodCoverage = Readonly<Partial<Record<NeedCategory, number>>>

export interface RawGoodSpec {
	key: string
	value: number
	carriage: number
	unit: string
	coverage: GoodCoverage
	minTechLevel: number
}

export type RecipeInputSpec = readonly [string, number]

export interface RecipeSpec {
	inputs: readonly RecipeInputSpec[]
	minTechLevel: number
}

export interface MadeGoodSpec extends RawGoodSpec {
	name: string
	hex: string
	recipes: readonly RecipeSpec[]
}

export interface CatalogueSpec extends RawGoodSpec {
	name: string
	color: [number, number, number]
	recipes: readonly RecipeSpec[]
}

export interface Good {
	index: number
	key: string
	name: string
	placementLabel: number
	value: number
	carriage: number
	unit: string
	coverage: Float64Array
	minTechLevel: number
	depositTechLevel: number
	recipes: readonly Int32Array[]
	recipeInputs: readonly Float64Array[]
	recipeTechLevel: Float64Array
	recipeEu5Share: Float64Array
	coastal: boolean
	tasteRural: number
	tasteUrban: number
	color: [number, number, number]
}

export interface FormatQuantityParams {
	good: Good
	amount: number
}

export interface Eu5ShareParams {
	input: RecipeInputSpec
	output: string
}
