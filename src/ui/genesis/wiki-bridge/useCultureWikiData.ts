import { useMemo } from "react"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { LANGUAGE_DISPLAY } from "@/ui/genesis/shared/language-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type { CultureWikiDataInput } from "@/ui/genesis/view/types"
import { CATALOG_SWATCH } from "@/ui/genesis/wiki-bridge/catalog-swatch"
import type { CultureWikiData } from "@/ui/wiki/culture/types"
import { rgb255ToCss } from "@/ui/wiki/nation/timeline-formatting"

export function useCultureWikiData(
	input: CultureWikiDataInput,
): CultureWikiData | null {
	const {
		world,
		history,
		planetName,
		selectedWikiCultureId: id,
		setSelectedWikiCultureId,
		getHeritageName,
	} = input
	return useMemo(() => {
		const frame = history.query?.frame
		if (!frame || id === null) return null
		const row = frame.cultures.find((entry) => entry.id === id)
		if (!row) return null
		const heritages = world?.heritages?.assignment
		const heritage = heritages?.[id] ?? -1
		const siblings = frame.cultures
			.filter((entry) => heritage >= 0 && heritages?.[entry.id] === heritage)
			.sort((a, b) => a.id - b.id)
		const speech = LANGUAGE_DISPLAY.speechHeritage({ world, culture: id })
		const drawn = world?.cultureTraditions
		const ethosIndex = drawn?.ethos[id] ?? CULTURE_TRADITIONS.none
		const ethos = TRADITION_CATALOG.ethoses[ethosIndex]
		const slots = drawn
			? Array.from(
					drawn.traditions.subarray(
						id * CULTURE_TRADITIONS.slots,
						(id + 1) * CULTURE_TRADITIONS.slots,
					),
				)
			: []
		return {
			name: row.name,
			color: rgb255ToCss([...row.color]),
			heritageName:
				heritage >= 0 ? `${getHeritageName(heritage)} heritage` : "",
			language: {
				name: speech >= 0 ? getHeritageName(speech) : "",
				color:
					speech >= 0 && world?.heritages
						? rgbToCss([
								world.heritages.colors[3 * speech],
								world.heritages.colors[3 * speech + 1],
								world.heritages.colors[3 * speech + 2],
							])
						: "",
				adopted: speech >= 0 && speech !== heritage,
			},
			ethos: ethos
				? [
						{
							label: ethos.label,
							description: ethos.description,
							color: CATALOG_SWATCH.color({
								catalog: "ethos",
								index: ethosIndex,
							}),
						},
					]
				: [],
			traditions: slots
				.filter((index) => index !== CULTURE_TRADITIONS.none)
				.map((index) => ({
					label: TRADITION_CATALOG.entries[index].label,
					description: TRADITION_CATALOG.entries[index].description,
					color: CATALOG_SWATCH.color({ catalog: "tradition", index }),
				})),
			siblings: siblings
				.filter((sibling) => sibling.id !== id)
				.map((sibling) => ({
					key: sibling.key,
					name: sibling.name,
					color: rgb255ToCss([...sibling.color]),
					dimmed: false,
					title: sibling.name,
					onClick: () => setSelectedWikiCultureId(sibling.id),
				})),
			onBack: () => setSelectedWikiCultureId(null),
			planetTitle: planetName,
		}
	}, [
		world,
		history.query,
		planetName,
		id,
		setSelectedWikiCultureId,
		getHeritageName,
	])
}
