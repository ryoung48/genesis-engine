import type {
	BlendRgbParams,
	EarthHistoryGovernmentFamily,
	GovernmentReformLabelParams,
	HistoryGovernmentLabelParams,
} from "@/model/history/earth/government/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentType } from "@/model/society/types"
import { GOVERNMENT_COLORS_BY_TYPE } from "@/ui/genesis/political/government-colors"

const earthHistoryGovernmentFamilies: readonly EarthHistoryGovernmentFamily[] =
	["tribal", "monarchy", "republic", "theocracy"]

const earthHistoryGovernmentFamilyLabels: Record<
	EarthHistoryGovernmentFamily,
	string
> = {
	tribal: "Tribal",
	monarchy: "Monarchy",
	republic: "Republic",
	theocracy: "Theocracy",
}

const earthHistoryGovernmentFamilyColors: Record<
	EarthHistoryGovernmentFamily,
	[number, number, number]
> = {
	tribal: GOVERNMENT_COLORS_BY_TYPE.tribal_monarchy,
	monarchy: GOVERNMENT_COLORS_BY_TYPE.absolute_monarchy,
	republic: GOVERNMENT_COLORS_BY_TYPE.presidential_republic,
	theocracy: GOVERNMENT_COLORS_BY_TYPE.theocracy,
}

const earthHistoryNoGovernmentColor: [number, number, number] = [0.2, 0.2, 0.22]

const WHITE_RGB: [number, number, number] = [1, 1, 1]
const BLACK_RGB: [number, number, number] = [0, 0, 0]
const LIGHTNESS_SHIFT = 0.35

const FAMILY_TYPES: Record<
	EarthHistoryGovernmentFamily,
	readonly GovernmentType[]
> = {
	tribal: [
		"chiefdom",
		"tribal_monarchy",
		"tribal_federation",
		"native_council",
	],
	monarchy: [
		"feudal_monarchy",
		"elective_monarchy",
		"absolute_monarchy",
		"constitutional_monarchy",
		"warlord_state",
	],
	republic: [
		"oligarchic_republic",
		"dynastic_signoria",
		"peasant_republic",
		"presidential_republic",
		"parliamentary_republic",
		"pirate_republic",
	],
	theocracy: ["theocracy", "monastic_state", "imperial_cult"],
}

function hashUint(key: string): number {
	let h = 0
	for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
	return h >>> 0
}

function blendRgb({ a, b, t }: BlendRgbParams): [number, number, number] {
	return [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
}

function toDisplayLabel(value: string): string {
	return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatGovernmentReformLabel(value: string): string {
	return toDisplayLabel(value).replace(/\s+Reform\b/g, "")
}

function normalizeGovernmentBase(governmentType: string | null): string | null {
	if (!governmentType) return null
	const normalized = governmentType.trim().toLowerCase()
	return normalized || null
}

function significantEarthHistoryReforms(
	reforms: Iterable<string> | null | undefined,
): string[] {
	return Array.from(reforms ?? [])
		.map((reform) => reform.trim().toLowerCase())
		.filter((reform) => reform && !/^early_gov_reform_\d+$/.test(reform))
		.sort()
}

function formatEarthHistoryGovernmentReformLabel({
	governmentReform,
}: GovernmentReformLabelParams): string | null {
	const normalized = governmentReform?.trim().toLowerCase() ?? ""
	if (!normalized) return null
	return formatGovernmentReformLabel(normalized)
}

function formatHistoryGovernmentLabel({
	governmentType,
	governmentReform,
}: HistoryGovernmentLabelParams): string | null {
	const proceduralLabel = governmentType
		? GOVERNMENT_CATALOG.entries[governmentType as GovernmentType]?.label
		: undefined
	return (
		formatEarthHistoryGovernmentReformLabel({ governmentReform }) ??
		proceduralLabel
	)
}

function getEarthHistoryGovernmentFamily(
	governmentType: string | null,
): EarthHistoryGovernmentFamily | null {
	switch (normalizeGovernmentBase(governmentType)) {
		case "tribal":
		case "native":
			return "tribal"
		case "monarchy":
		case "eu_gov":
			return "monarchy"
		case "republic":
			return "republic"
		case "theocracy":
			return "theocracy"
		default:
			return null
	}
}

function getEarthHistoryGovernmentColor(params: {
	governmentType: string | null
	governmentReform?: string | null
}): [number, number, number] | null {
	// Procedural histories pass a concrete GovernmentType string (e.g.
	// "feudal_monarchy") rather than an EU4 family base -- colour it directly
	// from the shared palette so one call site serves both modes.
	const direct = params.governmentType
		? GOVERNMENT_COLORS_BY_TYPE[params.governmentType as GovernmentType]
		: undefined
	if (direct) return [...direct] as [number, number, number]

	const family = getEarthHistoryGovernmentFamily(params.governmentType)
	if (!family) return null

	const types = FAMILY_TYPES[family]
	const significantReforms = significantEarthHistoryReforms(
		params.governmentReform ? [params.governmentReform] : null,
	)
	const seedKey =
		significantReforms.length > 0
			? `${family}|${significantReforms.join("|")}`
			: family
	const hash = hashUint(seedKey)
	const position = (hash % 65536) / 65535
	const segmentCount = types.length - 1
	const segment = Math.min(
		Math.floor(position * segmentCount),
		segmentCount - 1,
	)
	const t = position * segmentCount - segment
	const tone = blendRgb({
		a: GOVERNMENT_COLORS_BY_TYPE[types[segment]],
		b: GOVERNMENT_COLORS_BY_TYPE[types[segment + 1]],
		t,
	})
	const lightness = (hashUint(`${seedKey}|lightness`) / 4294967295) * 2 - 1
	return blendRgb({
		a: tone,
		b: lightness >= 0 ? WHITE_RGB : BLACK_RGB,
		t: Math.abs(lightness) * LIGHTNESS_SHIFT,
	})
}

function formatEarthHistoryGovernmentLabel(params: {
	governmentType: string | null
	governmentReform?: string | null
}): string | null {
	const family = getEarthHistoryGovernmentFamily(params.governmentType)
	if (!family) return normalizeGovernmentBase(params.governmentType)
	const reformLabel = formatEarthHistoryGovernmentReformLabel({
		governmentReform: params.governmentReform,
	})
	if (!reformLabel) return toDisplayLabel(family)
	return `${toDisplayLabel(family)} (${reformLabel})`
}

export const GOVERNMENT = {
	earthHistoryGovernmentFamilies,
	earthHistoryGovernmentFamilyLabels,
	earthHistoryGovernmentFamilyColors,
	earthHistoryNoGovernmentColor,
	getEarthHistoryGovernmentFamily,
	getEarthHistoryGovernmentColor,
	formatEarthHistoryGovernmentReformLabel,
	formatEarthHistoryGovernmentLabel,
	formatHistoryGovernmentLabel,
}
