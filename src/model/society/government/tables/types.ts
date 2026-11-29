import type {
	GovernmentAuthority,
	GovernmentForm,
} from "@/model/society/government/types"

export type SovereignForm = Exclude<GovernmentForm, "colonial">

export interface ShareTable<Column extends string> {
	columns: readonly Column[]
	anchors: number[]
	rows: readonly (readonly number[])[]
}

export interface ShareLookupParams<Column extends string> {
	table: ShareTable<Column>
	leadingTechLevel: number
}

export interface AuthoritySharesParams extends LeadingTechParams {
	form: GovernmentForm
}

export interface SuccessionSharesParams extends AuthoritySharesParams {
	authority: GovernmentAuthority
}

export interface LeadingTechParams {
	leadingTechLevel: number
}

export type AuthorityTables = Record<
	GovernmentForm,
	ShareTable<GovernmentAuthority>
>
export type SuccessionWeights = readonly [number, number, number, number]
export type SuccessionTable = Record<
	GovernmentForm,
	Partial<Record<GovernmentAuthority, SuccessionWeights>>
>
