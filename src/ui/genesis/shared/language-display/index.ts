import type { LanguageCultureParams } from "@/ui/genesis/shared/language-display/types"

function speechHeritage({ world, culture }: LanguageCultureParams): number {
	if (culture < 0) return -1
	const area = world?.languages?.assignment[culture] ?? -1
	const speaker = area < 0 ? culture : (world?.languages?.seeds[area] ?? -1)
	return world?.heritages?.assignment[speaker] ?? -1
}

export const LANGUAGE_DISPLAY = { speechHeritage }
