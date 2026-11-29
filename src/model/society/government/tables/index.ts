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
		[66, 33, 0.5, 0.5],
		[60, 39, 0.5, 0.5],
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
			"warlord_state",
			"constitutional_monarchy",
			"semi_constitutional_monarchy",
		],
		anchors: [1.4, 2, 2.5, 2.85, 3.15, 3.3, 4.21, 4.66, 5.64, 6.2, 7.08, 7.8],
		rows: [
			[0, 35, 60, 5, 0, 0],
			[0, 25, 70, 5, 0, 0],
			[29, 5, 61, 5, 0, 0],
			[55, 8, 32, 5, 0, 0],
			[66, 10, 18, 6, 0, 0],
			[68, 12, 14, 6, 0, 0],
			[60, 10, 24, 6, 0, 0],
			[45, 5, 45, 3, 2, 0],
			[35, 2, 45, 3, 7, 8],
			[12, 1, 27, 5, 30, 25],
			[3, 3, 27, 3, 48, 16],
			[0, 0, 9, 0, 68, 23],
		],
	},
	republic: {
		columns: [
			"democratic_city_state",
			"oligarchic_republic",
			"peasant_republic",
			"pirate_republic",
			"dynastic_signoria",
			"confederal_republic",
			"presidential_republic",
			"parliamentary_republic",
			"semi_presidential_republic",
			"military_junta",
			"dictatorial_rule",
			"socialist_state",
			"fascist_state",
		],
		anchors: [2, 2.25, 2.5, 2.85, 3.3, 4.21, 4.66, 5.64, 6.2, 6.56, 7.08, 7.8],
		rows: [
			[30, 65, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0],
			[40, 50, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0],
			[15, 70, 0, 0, 0, 15, 0, 0, 0, 0, 0, 0, 0],
			[0, 70, 10, 5, 0, 15, 0, 0, 0, 0, 0, 0, 0],
			[0, 68, 12, 5, 5, 10, 0, 0, 0, 0, 0, 0, 0],
			[0, 70, 8, 3, 9, 10, 0, 0, 0, 0, 0, 0, 0],
			[0, 70, 5, 5, 5, 15, 0, 0, 0, 0, 0, 0, 0],
			[0, 15, 0, 0, 0, 10, 55, 5, 0, 5, 10, 0, 0],
			[0, 0, 0, 0, 0, 4, 62, 12, 0, 8, 14, 0, 0],
			[0, 0, 0, 0, 0, 3, 35, 22, 2, 8, 15, 3, 12],
			[0, 0, 0, 0, 0, 1, 25, 15, 3, 25, 15, 16, 0],
			[0, 0, 0, 0, 0, 1, 21, 35, 13, 4, 22, 4, 0],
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
