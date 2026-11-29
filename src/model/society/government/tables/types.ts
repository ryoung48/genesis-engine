import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

export type SovereignFamily = Exclude<GovernmentFamily, "colonial">

export interface ShareTable<Column extends string> {
	columns: Column[]
	anchors: number[]
	rows: number[][]
}

export interface ShareLookupParams<Column extends string> {
	table: ShareTable<Column>
	leadingTechLevel: number
}

export interface FamilyTypeSharesParams {
	family: GovernmentFamily
	leadingTechLevel: number
}

export interface LeadingTechParams {
	leadingTechLevel: number
}

export type TypeTables = Record<GovernmentFamily, ShareTable<GovernmentType>>
