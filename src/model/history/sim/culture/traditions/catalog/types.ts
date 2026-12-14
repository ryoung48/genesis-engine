export type Ethos =
	| "communal"
	| "stoic"
	| "spiritual"
	| "bellicose"
	| "egalitarian"
	| "courtly"
	| "bureaucratic"

export type TraditionTerm =
	| "hills"
	| "mountains"
	| "plateau"
	| "wetland"
	| "forest"
	| "jungle"
	| "forest_or_jungle"
	| "dryland"
	| "desert"
	| "farmland"
	| "cold"
	| "coast"
	| "coast_majority"
	| "pastoral"
	| "settled"
	| "food_producing"
	| "vows"
	| "tribal"
	| "mixed_faith"

export interface EthosEntry {
	key: Ethos
	label: string
	description: string
	count: number
}

export interface TraditionEntry {
	key: string
	label: string
	description: string
	counts: readonly number[]
	terms: readonly TraditionTerm[]
	excludedEthos: readonly Ethos[]
}
