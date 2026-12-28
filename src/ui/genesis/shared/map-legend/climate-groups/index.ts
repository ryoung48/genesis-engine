import type {
	ClimateGroup,
	ClimateGroupingParams,
} from "@/ui/genesis/shared/map-legend/climate-groups/types"

/** Listed from hot to cold where that applies; the sea comes last. */
const PASTA_GROUPS: readonly ClimateGroup[] = [
	{ heading: "Hot", prefixes: ["H"] },
	{ heading: "Tropical", prefixes: ["T"] },
	{ heading: "Subtropical", prefixes: ["CT"] },
	{ heading: "Temperate", prefixes: ["CD"] },
	{ heading: "Mediterranean", prefixes: ["CM", "CAM"] },
	{ heading: "Steppe and dry savanna", prefixes: ["CA"] },
	{ heading: "Desert and semidesert", prefixes: ["A"] },
	{ heading: "Boreal", prefixes: ["CE"] },
	{ heading: "Tundra and ice", prefixes: ["CF", "CG", "CI"] },
	{ heading: "Extreme seasons", prefixes: ["E"] },
	{ heading: "Ocean", prefixes: ["O", "o"] },
]

const KOPPEN_GROUPS: readonly ClimateGroup[] = [
	{ heading: "Tropical", prefixes: ["A"] },
	{ heading: "Dry", prefixes: ["B"] },
	{ heading: "Temperate", prefixes: ["C"] },
	{ heading: "Continental", prefixes: ["D"] },
	{ heading: "Polar", prefixes: ["E"] },
	{ heading: "Water", prefixes: ["O"] },
]

function groups(koppen: boolean): readonly ClimateGroup[] {
	return koppen ? KOPPEN_GROUPS : PASTA_GROUPS
}

function headingOf({ label, koppen }: ClimateGroupingParams): string | null {
	const group = groups(koppen).find(({ prefixes }) =>
		prefixes.some((prefix) => label.startsWith(prefix)),
	)
	return group?.heading ?? null
}

export const CLIMATE_GROUPS = { groups, headingOf }
