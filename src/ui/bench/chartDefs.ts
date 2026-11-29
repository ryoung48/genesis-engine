import type { TargetMetricId } from "@/bench/targets/types"
import type {
	BenchBox,
	BenchDistribution,
	BenchUnit,
	BenchWindow,
} from "@/bench/types"
import { COLOR } from "@/model/history/earth/color"
import { GOVERNMENT_AXES } from "@/model/society/government"
import type {
	GovernmentAuthority,
	GovernmentSuccession,
} from "@/model/society/government/types"
import type { DrilldownFamily } from "@/ui/bench/types"
import { uiChartPalette } from "@/ui/components/tokens"
import { aggregateGovernmentColor } from "@/ui/genesis/political/government-colors"
import {
	SIZE_BUCKET_LABELS,
	sizeBucketColor,
} from "@/ui/genesis/political/nation-size-distribution"

export interface ComboBarDef {
	label: string
	color: string
	value: (window: BenchWindow) => number | null
}

export interface ComboDrilldownDef {
	label: string
	outcomes: (window: BenchWindow) => BenchDistribution
}

export interface ComboChartDef {
	title: string
	bars: ComboBarDef[]
	drilldowns: ComboDrilldownDef[]
	p50: (window: BenchWindow) => number | null
	p90: (window: BenchWindow) => number | null
}

export interface BoxChartDef {
	title: string
	unit: BenchUnit
	target: TargetMetricId | null
	box: (window: BenchWindow) => BenchBox
}

export interface DistributionChartDef {
	title: string
	pick: (window: BenchWindow) => BenchDistribution
	order: string[]
	label: (params: { key: string }) => string
	color: (params: { key: string; index: number }) => string
}

const CATEGORIES = uiChartPalette.bench.categories

function categoryColor({ index }: { index: number }): string {
	return CATEGORIES[index % CATEGORIES.length]
}

export const COMBO_CHARTS: ComboChartDef[] = [
	{
		title:
			"Wars (attacker vs defender victories) and duration (years, p50 / p90)",
		bars: [
			{
				label: "Attacker won",
				color: uiChartPalette.bench.war.winner,
				value: (w) => sumValues(w.warOutcomes.attacker),
			},
			{
				label: "Defender won",
				color: uiChartPalette.bench.war.loser,
				value: (w) => sumValues(w.warOutcomes.defender),
			},
			{
				label: "No victor",
				color: uiChartPalette.bench.baseline,
				value: (w) => sumValues(w.warOutcomes.none),
			},
			{
				label: "Peaceful annexation",
				color: uiChartPalette.bench.annexation,
				value: (w) => w.peacefulAnnexations,
			},
		],
		p50: (w) => w.warYearsP50,
		p90: (w) => w.warYearsP90,
		drilldowns: [
			{ label: "Attacker won", outcomes: (w) => w.warOutcomes.attacker },
			{ label: "Defender won", outcomes: (w) => w.warOutcomes.defender },
			{ label: "No victor", outcomes: (w) => w.warOutcomes.none },
		],
	},
	{
		title:
			"Rebellions (rebel vs loyalist victories) and duration (years, p50 / p90)",
		bars: [
			{
				label: "Rebels won",
				color: uiChartPalette.bench.rebellion.winner,
				value: (w) => sumValues(w.rebellionOutcomes.rebels),
			},
			{
				label: "Loyalists won",
				color: uiChartPalette.bench.rebellion.loser,
				value: (w) => sumValues(w.rebellionOutcomes.loyalists),
			},
			{
				label: "No victor",
				color: uiChartPalette.bench.baseline,
				value: (w) => sumValues(w.rebellionOutcomes.none),
			},
		],
		p50: (w) => w.rebelWarYearsP50,
		p90: (w) => w.rebelWarYearsP90,
		drilldowns: [
			{ label: "Rebels won", outcomes: (w) => w.rebellionOutcomes.rebels },
			{
				label: "Loyalists won",
				outcomes: (w) => w.rebellionOutcomes.loyalists,
			},
			{ label: "No victor", outcomes: (w) => w.rebellionOutcomes.none },
		],
	},
]

function sumValues(distribution: BenchDistribution): number {
	return Object.values(distribution).reduce((sum, count) => sum + count, 0)
}

export const SIZE_CHART: DistributionChartDef = {
	title: "Sovereigns by size (provinces)",
	pick: (w) => w.sovereignSizes,
	order: Array.from(SIZE_BUCKET_LABELS.keys(), String),
	label: ({ key }) => SIZE_BUCKET_LABELS[Number(key)] ?? key,
	color: ({ key }) => sizeBucketColor(Number(key)),
}

export const DRILLDOWN_FAMILIES: DrilldownFamily[] = [...GOVERNMENT_AXES.forms]

export function familyLabel(family: DrilldownFamily): string {
	return GOVERNMENT_AXES.formLabels[family]
}

export function familyColor(form: DrilldownFamily): string {
	return COLOR.rgb01ToCss(
		aggregateGovernmentColor({ form, authority: "oligarchic" }),
	)
}

export function familySum(params: {
	distribution: BenchDistribution
	family: DrilldownFamily
}): number {
	return Object.entries(params.distribution).reduce(
		(sum, [type, count]) =>
			type.startsWith(formPrefix(params.family)) ? sum + count : sum,
		0,
	)
}

function formPrefix(form: DrilldownFamily): string {
	return form + "/"
}

export function governmentAuthorityDef(
	form: DrilldownFamily,
): DistributionChartDef {
	const prefix = formPrefix(form)
	const order = GOVERNMENT_AXES.authorities.map(
		(authority) => prefix + authority,
	)
	return {
		title: "Sovereigns by authority: " + familyLabel(form),
		pick: (w) =>
			Object.fromEntries(
				Object.entries(w.governments).filter(([key]) => key.startsWith(prefix)),
			),
		order,
		label: ({ key }) =>
			GOVERNMENT_AXES.authorityLabels[
				key.slice(prefix.length) as GovernmentAuthority
			],
		color: ({ key }) =>
			COLOR.rgb01ToCss(
				aggregateGovernmentColor({
					form,
					authority: key.slice(prefix.length) as GovernmentAuthority,
				}),
			),
	}
}

export const GOVERNMENT_SUCCESSION_CHART: DistributionChartDef = {
	title: "Sovereigns by succession",
	pick: (w) => w.governmentSuccessions,
	order: [...GOVERNMENT_AXES.successions],
	label: ({ key }) =>
		GOVERNMENT_AXES.successionLabels[key as GovernmentSuccession],
	color: categoryColor,
}

export const ARMY_BOX_CHART: BoxChartDef = {
	title:
		"Army size per sovereign (box p25–p75, whiskers p10–p90, line median, dot largest; band historical target for the largest)",
	unit: "count",
	target: "largestArmy",
	box: (w) => w.armySize,
}

export const NAVY_BOX_CHART: BoxChartDef = {
	title:
		"Navy ships per realm (box p25–p75, whiskers p10–p90, line median, dot largest; band historical target for the largest)",
	unit: "count",
	target: "largestFleet",
	box: (w) => w.ships,
}

export const TIES_CHART: DistributionChartDef = {
	title: "Diplomatic ties (realms with each tie)",
	pick: (w) => w.ties,
	order: [],
	label: ({ key }) => key,
	color: categoryColor,
}
