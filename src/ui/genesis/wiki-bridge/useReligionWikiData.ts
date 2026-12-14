import { useMemo } from "react"
import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { TEXT } from "@/model/shared/text"
import type { ReligionWikiDataInput } from "@/ui/genesis/view/types"
import { CATALOG_SWATCH } from "@/ui/genesis/wiki-bridge/catalog-swatch"
import {
	religionGroupLabel,
	religionOptionLabel,
} from "@/ui/genesis/wiki-bridge/religion-labels"
import { rgb255ToCss } from "@/ui/wiki/nation/timeline-formatting"
import type {
	ReligionWikiData,
	ReligionWikiDoctrine,
} from "@/ui/wiki/religion/types"

const DOCTRINE_TOPICS: Readonly<Record<string, string | undefined>> = {
	marriage_type: "Marriage & kinship",
	divorce: "Marriage & kinship",
	bastardry: "Marriage & kinship",
	consanguinity: "Marriage & kinship",
	homosexuality: "Conduct & social roles",
	adultery: "Conduct & social roles",
	witchcraft: "Conduct & social roles",
	kinslaying: "Conduct & social roles",
	gender: "Conduct & social roles",
	pluralism: "Authority & tolerance",
	head_of_faith: "Authority & tolerance",
	theocracy: "Authority & tolerance",
	pilgrimage: "Rites & religious life",
	funeral: "Rites & religious life",
	monasticism: "Rites & religious life",
}

export function useReligionWikiData(
	input: ReligionWikiDataInput,
): ReligionWikiData | null {
	const {
		world,
		history,
		planetName,
		selectedWikiReligionId: id,
		setSelectedWikiReligionId,
		setSelectedWikiNationId,
	} = input
	return useMemo(() => {
		const frame = history.query?.frame
		if (
			!frame ||
			id === null ||
			!world?.religionTypes ||
			!world.religionFamilies ||
			!world.holySites
		)
			return null
		const doctrine = RELIGION_DOCTRINE.of({
			religionTypes: world.religionTypes,
			religionFamilies: world.religionFamilies,
			forager: world.holySites.forager,
			seed: world.params.seed,
		})
		const width = RELIGION_DOCTRINE.groups.length
		const row = frame.religions.find((entry) => entry.id === id)
		if (!row || id * width >= doctrine.options.length) return null
		const family = world.religionFamilies[id]
		const siblings = frame.religions
			.filter((entry) => world.religionFamilies?.[entry.id] === family)
			.sort((a, b) => a.id - b.id)
		const doctrinesByTopic = new Map<string, ReligionWikiDoctrine[]>()
		for (const [index, group] of RELIGION_DOCTRINE.groups.entries()) {
			const topic = DOCTRINE_TOPICS[group.name] ?? "Other doctrines"
			const doctrines = doctrinesByTopic.get(topic) ?? []
			const option = doctrine.options[id * width + index]
			doctrines.push({
				label: religionGroupLabel(group.name),
				value: religionOptionLabel({
					group: group.name,
					option: group.options[option],
				}),
				differsFromFamily:
					option !== doctrine.baselineOptions[id * width + index],
			})
			doctrinesByTopic.set(topic, doctrines)
		}
		const familyName = (target: number) => {
			const first = frame.religions
				.filter((entry) => world.religionFamilies?.[entry.id] === target)
				.sort((a, b) => a.id - b.id)[0]
			return first ? `${first.name} family` : ""
		}
		const religionTenets = world.religionTenets
		const tenets = religionTenets
			? Array.from({ length: RELIGION_TENETS.perReligion }, (_, slot) => {
					const index =
						religionTenets.tenets[id * RELIGION_TENETS.perReligion + slot]
					const target = familyName(religionTenets.syncretism[id])
					return {
						label: RELIGION_TENETS.label({ index, family: target }),
						color: CATALOG_SWATCH.color({ catalog: "tenet", index }),
						description: RELIGION_TENETS.description({
							index,
							family: target,
						}),
					}
				})
			: []
		const holdings = new Map<number, number>()
		for (let province = 0; province < frame.provinceReligion.length; province++)
			if (frame.provinceReligion[province] === id) {
				const nation = frame.provinceNation[province]
				if (nation >= 0) holdings.set(nation, (holdings.get(nation) ?? 0) + 1)
			}
		return {
			name: row.name,
			color: rgb255ToCss([...row.color]),
			typeName: RELIGION.religionTypeNames[world.religionTypes[id]],
			familyName: `${siblings[0].name} family`,
			planetTitle: planetName,
			onBack: () => setSelectedWikiReligionId(null),
			siblings: siblings
				.filter((sibling) => sibling.id !== id)
				.map((sibling) => ({
					key: sibling.key,
					name: sibling.name,
					color: rgb255ToCss([...sibling.color]),
					dimmed: false,
					title: sibling.name,
					onClick: () => setSelectedWikiReligionId(sibling.id),
				})),
			doctrineGroups: Array.from(doctrinesByTopic, ([title, doctrines]) => ({
				title,
				doctrines,
			})),
			tenets,
			virtues: doctrine.virtues[id].map((trait) => TEXT.titleCase(trait)),
			sins: doctrine.sins[id].map((trait) => TEXT.titleCase(trait)),
			nations: [...holdings]
				.sort((a, b) => b[1] - a[1])
				.flatMap(([nationId, count]) => {
					const nation = frame.nations.get(nationId)
					return nation
						? [
								{
									key: String(nationId),
									name: nation.name,
									color: rgb255ToCss([...nation.color]),
									dimmed: false,
									title: `${count.toLocaleString()} provinces`,
									onClick: () => setSelectedWikiNationId(nationId),
								},
							]
						: []
				}),
		}
	}, [
		world,
		history.query,
		planetName,
		id,
		setSelectedWikiReligionId,
		setSelectedWikiNationId,
	])
}
