export type HomelandRule = "sea_worship" | "sacred_hunt" | "animal_totems"

export type TenetEligibility = HomelandRule | "syncretism" | "always"

export interface TenetEntry {
	key: string
	label: string
	description: string
	counts: readonly number[]
	eligibility: TenetEligibility
}

export type TenetCondition =
	| { kind: "doctrine"; key: string; group: string; options: readonly string[] }
	| { kind: "type"; key: string; types: readonly number[] }

export type TenetRow = Pick<
	TenetEntry,
	"key" | "label" | "description" | "counts"
>
