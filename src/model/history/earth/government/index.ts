import type {
	BlendRgbParams,
	EarthHistoryGovernmentFamily,
	GovernmentReformLabelParams,
	HistoryGovernmentLabelParams,
} from "@/model/history/earth/government/types"
import { GOVERNMENT_AXES } from "@/model/society/government"

import {
	aggregateGovernmentColor,
	GOVERNMENT_COLORS,
} from "@/ui/genesis/political/government-colors"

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

const earthHistoryGovernmentFamilyColors = Object.fromEntries(
	earthHistoryGovernmentFamilies.map((form) => [
		form,
		aggregateGovernmentColor({ form, authority: "oligarchic" }),
	]),
) as Record<EarthHistoryGovernmentFamily, [number, number, number]>

const earthHistoryNoGovernmentColor: [number, number, number] = [0.2, 0.2, 0.22]

const WHITE_RGB: [number, number, number] = [1, 1, 1]
const BLACK_RGB: [number, number, number] = [0, 0, 0]
const LIGHTNESS_SHIFT = 0.35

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
	const axes = GOVERNMENT_AXES.parse(governmentType)
	return axes
		? GOVERNMENT_AXES.label(axes)
		: (formatEarthHistoryGovernmentReformLabel({ governmentReform }) ??
				formatEarthHistoryGovernmentLabel({ governmentType, governmentReform }))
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
	const axes = GOVERNMENT_AXES.parse(params.governmentType)
	if (axes) return GOVERNMENT_COLORS.get(GOVERNMENT_AXES.encode(axes)) ?? null

	const family = getEarthHistoryGovernmentFamily(params.governmentType)
	if (!family) return null

	const authorities = GOVERNMENT_AXES.authorities
	const significantReforms = significantEarthHistoryReforms(
		params.governmentReform ? [params.governmentReform] : null,
	)
	const seedKey =
		significantReforms.length > 0
			? `${family}|${significantReforms.join("|")}`
			: family
	const hash = hashUint(seedKey)
	const position = (hash % 65536) / 65535
	const segmentCount = authorities.length - 1
	const segment = Math.min(
		Math.floor(position * segmentCount),
		segmentCount - 1,
	)
	const t = position * segmentCount - segment
	const tone = blendRgb({
		a: aggregateGovernmentColor({
			form: family,
			authority: authorities[segment],
		}),
		b: aggregateGovernmentColor({
			form: family,
			authority: authorities[segment + 1],
		}),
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
