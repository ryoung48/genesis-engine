import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_AXES } from "@/model/society/government"
import type {
	AuthoritySharesParams,
	AuthorityTables,
	LeadingTechParams,
	ShareLookupParams,
	ShareTable,
	SovereignForm,
	SuccessionSharesParams,
	SuccessionTable,
} from "@/model/society/government/tables/types"
import type { GovernmentSuccession } from "@/model/society/government/types"

const forms: ShareTable<SovereignForm> = {
	columns: ["tribal", "monarchy", "republic", "theocracy"],
	anchors: [1.33, 1.4, 2, 2.25, 2.5, 2.85, 3.15, 3.3, 4.66, 6.2, 7.8],
	rows: [
		[100, 0, 0, 0],
		[80, 15, 0, 5],
		[65, 28, 4, 3],
		[60, 22, 16, 2],
		[72, 24, 3, 1],
		[67, 31, 1, 1],
		[58, 40, 1, 1],
		[48, 46, 2, 4],
		[51, 40, 6, 3],
		[5, 52, 42, 1],
		[0, 20, 79, 1],
	],
}

const colonial: ShareTable<"colonial"> = {
	columns: ["colonial"],
	anchors: [4.3, 4.66, 5.9, 6.2, 7.8],
	rows: [[0], [10], [18], [43], [0.5]],
}

const authorities: AuthorityTables = {
	tribal: {
		columns: GOVERNMENT_AXES.authorities,
		anchors: [0],
		rows: [[15, 60, 5, 20]],
	},
	monarchy: {
		columns: GOVERNMENT_AXES.authorities,
		anchors: [1.4, 2, 2.25, 2.5, 2.85, 3.15, 3.3, 4.66, 6.2, 7.8],
		rows: [
			[60, 0, 35, 5],
			[45, 0, 50, 5],
			[55, 2, 38, 5],
			[65, 0, 32, 3],
			[45, 0, 50, 5],
			[30, 0, 65, 5],
			[25, 1, 69, 5],
			[60, 8, 27, 5],
			[35, 45, 18, 2],
			[18, 72, 5, 5],
		],
	},
	republic: {
		columns: GOVERNMENT_AXES.authorities,
		anchors: [2, 2.25, 2.5, 2.85, 3.15, 3.3, 4.66, 6.2, 7.8],
		rows: [
			[5, 35, 55, 5],
			[5, 30, 60, 5],
			[5, 30, 60, 5],
			[5, 10, 80, 5],
			[5, 10, 80, 5],
			[5, 10, 80, 5],
			[5, 10, 80, 5],
			[20, 45, 32, 3],
			[20, 45, 34, 1],
		],
	},
	theocracy: {
		columns: GOVERNMENT_AXES.authorities,
		anchors: [0],
		rows: [[55, 5, 37, 3]],
	},
	colonial: {
		columns: GOVERNMENT_AXES.authorities,
		anchors: [4.66, 5.9, 6.2, 7.8],
		rows: [
			[40, 20, 35, 5],
			[40, 15, 40, 5],
			[40, 15, 40, 5],
			[20, 70, 5, 5],
		],
	},
}

const succession: SuccessionTable = {
	tribal: {
		autocratic: [90, 0, 10, 0],
		assembly: [40, 0, 60, 0],
		oligarchic: [2875 / 45, 0, 1625 / 45, 0],
		confederate: [0, 0, 100, 0],
	},
	monarchy: {
		autocratic: [0, 95, 0, 5],
		assembly: [0, 95, 5, 0],
		confederate: [0, 30, 70, 0],
	},
	republic: {
		autocratic: [0, 10, 0, 90],
		assembly: [0, 0, 100, 0],
		oligarchic: [0, 0, 100, 0],
		confederate: [0, 0, 100, 0],
	},
	theocracy: {
		autocratic: [0, 15, 0, 85],
		assembly: [0, 0, 0, 100],
		oligarchic: [0, 0, 0, 100],
		confederate: [0, 10, 0, 90],
	},
	colonial: {
		autocratic: [0, 0, 0, 100],
		assembly: [0, 0, 0, 100],
		oligarchic: [0, 0, 0, 100],
		confederate: [0, 0, 0, 100],
	},
}

const oligarchicMonarchy: ShareTable<GovernmentSuccession> = {
	columns: GOVERNMENT_AXES.successions,
	anchors: authorities.monarchy.anchors,
	rows: [69, 77, 74, 78, 82, 85, 86, 78, 70, 50].map((heir) => [
		0,
		heir,
		100 - heir,
		0,
	]),
}

function lookup<Column extends string>({
	table,
	leadingTechLevel,
}: ShareLookupParams<Column>) {
	return table.columns.map((column, index) => ({
		column,
		share: MATH.piecewise({
			domain: table.anchors,
			range: table.rows.map((row) => row[index]),
			x: leadingTechLevel,
		}),
	}))
}

function formShares({ leadingTechLevel }: LeadingTechParams) {
	return lookup({ table: forms, leadingTechLevel })
}

function colonialFraction({ leadingTechLevel }: LeadingTechParams): number {
	return lookup({ table: colonial, leadingTechLevel })[0].share / 100
}

function authorityShares({ form, leadingTechLevel }: AuthoritySharesParams) {
	return lookup({ table: authorities[form], leadingTechLevel })
}

function successionShares({
	form,
	authority,
	leadingTechLevel,
}: SuccessionSharesParams) {
	if (form === "monarchy" && authority === "oligarchic")
		return lookup({ table: oligarchicMonarchy, leadingTechLevel })
	const weights = succession[form][authority]
	if (!weights)
		throw new RangeError(`No succession weights for ${form}/${authority}`)
	return GOVERNMENT_AXES.successions.map((column, index) => ({
		column,
		share: weights[index],
	}))
}

export const GOVERNMENT_TABLES = {
	formShares,
	colonialFraction,
	authorityShares,
	successionShares,
}
