import { COLOR } from "@/model/history/earth/color"
import { GOVERNMENT } from "@/model/history/earth/government"
import { RELIGION } from "@/model/history/sim/religion"
import { DEJURE } from "@/model/society/dejure"
import { TITLES } from "@/model/society/titles"
import { wayOfLifeBlend } from "@/ui/genesis/shared/colors"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"
import {
	nationMapColor,
	subjectStandings,
	tierForTitlesMode,
} from "@/ui/genesis/shared/history-region-colors"
import { LAND_STATUS } from "@/ui/genesis/shared/land-status"
import type {
	FramedLegendInput,
	SocietyLegend,
} from "@/ui/genesis/shared/map-legend/society/types"
import { LEGEND_TALLY } from "@/ui/genesis/shared/map-legend/tally"
import type {
	LegendEntry,
	MapLegendInput,
	Rgb,
} from "@/ui/genesis/shared/map-legend/types"
import { isTitlesNationMode } from "@/ui/genesis/shared/map-modes"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import {
	basinColor,
	UNOWNED_GRAY,
} from "@/ui/genesis/shared/region-colors/palette"
import {
	TITLE_TIER_COLORS,
	TITLE_TIER_LABELS,
} from "@/ui/genesis/shared/title-colors"

const DESOLATE = LAND_STATUS.color({ status: "desolate" })
const WHITE: Rgb = [1, 1, 1]

function rank<Key>({
	input,
	keyAt,
	entryOf,
}: {
	input: MapLegendInput
	keyAt: (province: number) => Key | null
	entryOf: (key: Key) => LegendEntry
}): LegendEntry[] {
	const { regionProvince } = input.world.provinces
	return LEGEND_TALLY.largestFirst({
		regions: regionProvince.length,
		keyAt: (region) =>
			regionProvince[region] < 0 ? null : keyAt(regionProvince[region]),
		entryOf,
	})
}

function unownedLand({
	world,
	frame,
}: Pick<MapLegendInput, "world" | "frame">): LegendEntry[] {
	const { desolate, count } = world.provinces
	const present = new Set<string>()
	for (let province = 0; province < count; province++) {
		if (desolate[province]) present.add("desolate")
		else if (!frame || frame.provinceNation[province] < 0)
			present.add(
				LAND_STATUS.statusAt({
					provinceStatus: frame?.provinceStatus ?? null,
					province,
				}) ?? "unowned",
			)
	}
	return [
		...(present.has("stateless")
			? [
					{
						label: "Stateless",
						color: LAND_STATUS.color({ status: "stateless" }),
					},
				]
			: []),
		...(present.has("uninhabited")
			? [
					{
						label: "Uninhabited",
						color: LAND_STATUS.color({ status: "uninhabited" }),
					},
				]
			: []),
		...(present.has("unowned")
			? [{ label: "No nation", color: UNOWNED_GRAY }]
			: []),
		...(present.has("desolate")
			? [{ label: "Desolate", color: DESOLATE }]
			: []),
	]
}

function emptyLand(input: MapLegendInput): LegendEntry[] {
	return unownedLand(input).filter(
		({ label }) => label === "Uninhabited" || label === "Desolate",
	)
}

function nations(input: FramedLegendInput): SocietyLegend {
	const { frame, nationMode, world } = input
	const ownerOf = (province: number) =>
		world.provinces.desolate[province] || frame.provinceNation[province] < 0
			? null
			: frame.provinceNation[province]
	const nationEntry = (id: number) => ({
		label: frame.nations.get(id)?.name ?? "",
		color: nationMapColor({ frame, id }),
	})
	const others = unownedLand(input)

	if (nationMode === "government") {
		const labels = new Map<string, LegendEntry>()
		const entries = rank({
			input,
			keyAt: (province) => {
				const owner = ownerOf(province)
				if (owner === null) return null
				const nation = frame.nations.get(owner)
				const government = {
					governmentType: nation?.government ?? null,
					governmentReform: nation?.governmentReform,
				}
				const label =
					GOVERNMENT.formatHistoryGovernmentLabel(government) ?? "Unknown"
				if (!labels.has(label))
					labels.set(label, {
						label: label,
						color:
							GOVERNMENT.getEarthHistoryGovernmentColor(government) ??
							GOVERNMENT.earthHistoryNoGovernmentColor,
					})
				return label
			},
			entryOf: (label) =>
				labels.get(label) ?? { label: label, color: UNOWNED_GRAY },
		})
		return { title: "Government", entries, others, note: null }
	}
	if (nationMode === "dynasty")
		return {
			title: "Dynasties",
			entries: rank({
				input,
				keyAt: (province) => {
					const owner = ownerOf(province)
					return owner === null
						? null
						: (frame.nations.get(owner)?.ruler?.dynasty ?? "")
				},
				entryOf: (dynasty) =>
					dynasty
						? { label: dynasty, color: COLOR.dynastyColor(dynasty) }
						: { label: "No dynasty", color: DESOLATE },
			}),
			others,
			note: null,
		}
	if (nationMode === "subjects") {
		const standings = subjectStandings(frame)
		const byLabel = new Map(
			Array.from(standings.values(), ({ label, color }) => [label, color]),
		)
		return {
			title: "Subjects",
			entries: rank({
				input,
				keyAt: (province) =>
					standings.get(frame.provinceNation[province])?.label ?? null,
				entryOf: (label) => ({
					label: label,
					color: byLabel.get(label) ?? WHITE,
				}),
			}),
			others: [{ label: "Neither subject nor overlord", color: WHITE }],
			note: null,
		}
	}
	if (nationMode === "titlesRanks" && frame.titles) {
		const seatRank = DEJURE.seatRank({
			titles: frame.titles,
			provinceCount: frame.provinceCount,
			heldOnly: true,
		})
		const present = new Set(
			seatRank.filter((_rank, province) => ownerOf(province) !== null),
		)
		return {
			title: "Highest title seated here",
			entries: TITLES.tierOrder.flatMap((tier, index) =>
				present.has(index)
					? [{ label: TITLE_TIER_LABELS[tier], color: TITLE_TIER_COLORS[tier] }]
					: [],
			),
			others,
			note: null,
		}
	}
	const tier = tierForTitlesMode(nationMode)
	if (tier && frame.titles) {
		const { titles, provinceCount } = frame
		const titleOf = DEJURE.tierRegion({
			titles,
			provinceCount,
			tier: TITLES.tierOrder.indexOf(tier),
		})
		const holderOf = (province: number) =>
			titleOf[province] < 0 ? -1 : titles.holder[titleOf[province]]
		const vacant = frame.provinceNation.some(
			(_owner, province) =>
				ownerOf(province) !== null && holderOf(province) < 0,
		)
		return {
			title: `${TITLE_TIER_LABELS[tier]} title holders`,
			entries: rank({
				input,
				keyAt: (province) =>
					ownerOf(province) === null || holderOf(province) < 0
						? null
						: holderOf(province),
				entryOf: nationEntry,
			}),
			others: [
				...(vacant ? [{ label: "No holder", color: UNOWNED_GRAY }] : []),
				...others,
			],
			note: "Shades of a nation's colour tell its titles apart.",
		}
	}
	return {
		title: "Nations",
		entries: rank({ input, keyAt: ownerOf, entryOf: nationEntry }),
		others,
		note: isTitlesNationMode(nationMode)
			? "Shades of a nation's colour tell its titles apart."
			: null,
	}
}

function cultures(input: FramedLegendInput): SocietyLegend {
	const { frame, cultureColors } = input
	return {
		title: "Cultures",
		entries: rank({
			input,
			keyAt: settled({ input, assignment: frame.provinceCulture }),
			entryOf: (id) => ({
				label: frame.cultures[id].name,
				color:
					cultureColors?.get(frame.cultures[id].key) ??
					COLOR.hashColorForKey(`culture:${id}`),
			}),
		}),
		others: emptyLand(input),
		note: null,
	}
}

function settled({
	input: { frame },
	assignment,
}: {
	input: FramedLegendInput
	assignment: Int32Array
}) {
	return (province: number) =>
		assignment[province] < 0 ||
		LAND_STATUS.statusAt({
			provinceStatus: frame.provinceStatus,
			province,
		}) === "uninhabited"
			? null
			: assignment[province]
}

function religions(input: FramedLegendInput): SocietyLegend {
	const { frame, religionColors, religionMode, world } = input
	const religionOf = settled({ input, assignment: frame.provinceReligion })
	const types = religionMode === "types" ? world.religionTypes : null
	const others = emptyLand(input)
	if (types)
		return {
			title: "Religion types",
			entries: rank({
				input,
				keyAt: (province) => {
					const religion = religionOf(province)
					return religion === null ? null : types[religion]
				},
				entryOf: (type) => {
					const [r, g, b] = RELIGION.religionTypeColors[type]
					return { label: RELIGION.religionTypeNames[type], color: [r, g, b] }
				},
			}),
			others,
			note: null,
		}
	return {
		title: "Religions",
		entries: rank({
			input,
			keyAt: religionOf,
			entryOf: (id) => ({
				label: frame.religions[id].name,
				color:
					religionColors?.get(frame.religions[id].key) ??
					COLOR.hashColorForKey(`religion:${id}`),
			}),
		}),
		others,
		note: null,
	}
}

function markets(input: MapLegendInput): SocietyLegend | null {
	const centers = input.world.markets
	if (!centers) return null
	const colors = MARKET_DISPLAY.colors(input.world)
	return {
		title: "Markets",
		entries: rank({
			input,
			keyAt: (province) => (centers[province] < 0 ? null : centers[province]),
			entryOf: (center) => ({
				label: input.provinceName(center),
				color: colors[center] ?? basinColor(center),
			}),
		}),
		others: centers.includes(-1)
			? [{ label: "No market", color: UNOWNED_GRAY }]
			: [],
		note: null,
	}
}

function waysOfLife(input: MapLegendInput): SocietyLegend {
	return {
		title: "Way of life",
		entries: [
			{
				label: "Foraging",
				color: wayOfLifeBlend({ forage: 1, farm: 0, herd: 0 }),
			},
			{
				label: "Farming",
				color: wayOfLifeBlend({ forage: 0, farm: 1, herd: 0 }),
			},
			{
				label: "Herding",
				color: wayOfLifeBlend({ forage: 0, farm: 0, herd: 1 }),
			},
		],
		others: emptyLand(input),
		note: "In-between colours are mixtures.",
	}
}

function build(input: MapLegendInput): SocietyLegend | null {
	const { world, frame, colorMode, societyMode } = input
	if (!world.provinces) return null
	const framed = frame ? { ...input, frame } : null
	if (colorMode === "nations") return framed ? nations(framed) : null
	if (getBaseMapMode(colorMode) !== "population") return null
	if (societyMode === "culture") return framed ? cultures(framed) : null
	if (societyMode === "religion") return framed ? religions(framed) : null
	if (societyMode === "markets") return markets(input)
	if (societyMode === "wayOfLife") return waysOfLife(input)
	return {
		title: "",
		entries: [],
		others: emptyLand(input).filter(
			({ label }) => societyMode !== "farming" || label === "Desolate",
		),
		note: null,
	}
}

export const LEGEND_SOCIETY = { build }
