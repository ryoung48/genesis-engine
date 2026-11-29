import { MATH } from "@/model/shared/math/core"
import type {
	FamilyTypeSharesParams,
	LeadingTechParams,
	ShareLookupParams,
	ShareTable,
	SovereignFamily,
	TypeTables,
} from "@/model/society/government/tables/types"

// Percentages keyed by leading tech level; every row sums to 100. Sources are
// in docs/terrestrial/politics/government-types.md.
const families: ShareTable<SovereignFamily> = {
	columns: ["tribal", "monarchy", "republic", "theocracy"],
	anchors: [
		1.33, 1.4, 2, 2.25, 2.5, 2.85, 3.15, 3.3, 4.21, 4.66, 5.64, 6.2, 7.08, 7.8,
	],
	rows: [
		[100, 0, 0, 0],
		[85, 12, 0, 3],
		[72, 24, 2, 2],
		[68, 19, 11, 2],
		[73, 24, 2, 1],
		[66, 32, 1, 1],
		[60, 38, 1, 1],
		[51, 43, 2, 4],
		[53, 39, 5, 3],
		[55, 36, 6, 3],
		[42, 46, 11, 1],
		[8, 58, 32, 2],
		[0, 21, 78, 1],
		[0, 21, 77, 2],
	],
}

// Share of state-held provinces held as colonies.
const colonial: ShareTable<"colonial"> = {
	columns: ["colonial"],
	anchors: [4.21, 4.66, 5.93, 6.2, 6.56, 7.08, 7.8],
	rows: [[0], [10], [17], [43], [35], [1], [0.5]],
}

const types: TypeTables = {
	tribal: {
		columns: [
			"chiefdom",
			"tribal_monarchy",
			"tribal_federation",
			"native_council",
		],
		anchors: [2.5, 3.15, 4.21, 4.66, 5.64],
		rows: [
			[39, 23, 3, 35],
			[28, 31, 2, 39],
			[24, 33, 4, 39],
			[24, 34, 4, 38],
			[36, 37, 1, 26],
		],
	},
	monarchy: {
		columns: [
			"feudal_monarchy",
			"elective_monarchy",
			"absolute_monarchy",
			"constitutional_monarchy",
			"semi_constitutional_monarchy",
		],
		anchors: [1.4, 2, 2.5, 2.85, 3.15, 3.3, 4.21, 4.66, 5.64, 6.2, 7.08, 7.8],
		rows: [
			[5, 35, 60, 0, 0],
			[5, 25, 70, 0, 0],
			[34, 5, 61, 0, 0],
			[60, 8, 32, 0, 0],
			[72, 10, 18, 0, 0],
			[74, 12, 14, 0, 0],
			[66, 10, 24, 0, 0],
			[48, 5, 45, 2, 0],
			[38, 2, 45, 7, 8],
			[17, 1, 27, 30, 25],
			[6, 3, 27, 48, 16],
			[0, 0, 9, 68, 23],
		],
	},
	republic: {
		columns: [
			"oligarchic_republic",
			"dynastic_signoria",
			"presidential_republic",
			"parliamentary_republic",
			"semi_presidential_republic",
			"military_junta",
			"one_party_state",
		],
		anchors: [2, 2.25, 2.5, 2.85, 3.3, 4.21, 4.66, 5.64, 6.2, 6.56, 7.08, 7.8],
		rows: [
			[100, 0, 0, 0, 0, 0, 0],
			[100, 0, 0, 0, 0, 0, 0],
			[100, 0, 0, 0, 0, 0, 0],
			[100, 0, 0, 0, 0, 0, 0],
			[95, 5, 0, 0, 0, 0, 0],
			[91, 9, 0, 0, 0, 0, 0],
			[95, 5, 0, 0, 0, 0, 0],
			[15, 0, 69, 6, 0, 10, 0],
			[0, 0, 73, 13, 0, 14, 0],
			[0, 0, 46, 22, 2, 15, 15],
			[0, 0, 41, 15, 3, 25, 16],
			[0, 0, 32, 35, 13, 16, 4],
		],
	},
	theocracy: {
		columns: ["theocracy", "imperial_cult", "monastic_state"],
		anchors: [2.5, 3.3, 4.66, 6.2],
		rows: [
			[55, 45, 0],
			[87, 0, 13],
			[90, 0, 10],
			[100, 0, 0],
		],
	},
	colonial: {
		columns: ["trading_company", "crown_colony", "settler_colony"],
		anchors: [4.21, 4.66, 5.64, 6.2, 7.8],
		rows: [
			[0, 100, 0],
			[30, 50, 20],
			[15, 60, 25],
			[3, 85, 12],
			[0, 60, 40],
		],
	},
}

const minimumCapitalTechLevel = Object.fromEntries(
	Object.values(types).flatMap(({ anchors, columns, rows }) =>
		columns.map((type, column) => {
			const introduction = rows.findIndex((row) => row[column] > 0)
			return [type, introduction === 0 ? 0 : anchors[introduction]] as const
		}),
	),
)

function lookup<Column extends string>({
	table,
	leadingTechLevel,
}: ShareLookupParams<Column>): { column: Column; share: number }[] {
	return table.columns.map((column, index) => ({
		column,
		share: MATH.piecewise({
			domain: table.anchors,
			range: table.rows.map((row) => row[index]),
			x: leadingTechLevel,
		}),
	}))
}

function familyShares({ leadingTechLevel }: LeadingTechParams) {
	return lookup({ table: families, leadingTechLevel })
}

function colonialFraction({ leadingTechLevel }: LeadingTechParams): number {
	return lookup({ table: colonial, leadingTechLevel })[0].share / 100
}

function typeShares({ family, leadingTechLevel }: FamilyTypeSharesParams) {
	return lookup({ table: types[family], leadingTechLevel })
}

export const GOVERNMENT_TABLES = {
	families,
	colonial,
	types,
	minimumCapitalTechLevel,
	familyShares,
	colonialFraction,
	typeShares,
}
