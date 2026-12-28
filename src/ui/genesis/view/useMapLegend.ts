import { useMemo } from "react"
import type { RawOrganizationReference } from "@/model/history/earth/data-source/types"
import { ORGANIZATION_CATEGORIES } from "@/model/history/earth/organization-categories"
import { MAP_LEGEND } from "@/ui/genesis/shared/map-legend"
import type {
	MapLegend,
	MapLegendOrganization,
	Rgb,
} from "@/ui/genesis/shared/map-legend/types"
import type { MapLegendHookInput } from "@/ui/genesis/view/types"

const WHITE: Rgb = [1, 1, 1]

function organizationLegend(
	reference: RawOrganizationReference,
): MapLegendOrganization {
	const toRgb = ([r, g, b]: readonly number[]): Rgb => [
		r / 255,
		g / 255,
		b / 255,
	]
	const categories = ORGANIZATION_CATEGORIES.orgCategorySchemas[reference.id]
		?.categories ?? [{ id: "member", label: "Member" }]
	return {
		name: reference.name,
		entries: [
			...categories.map(({ label, color, striped }) => ({
				label,
				color: toRgb(color ?? reference.color),
				...(striped ? { stripe: WHITE } : {}),
			})),
			{ label: "Outside", color: WHITE },
		],
	}
}

export function useMapLegend(input: MapLegendHookInput): MapLegend | null {
	const {
		visible,
		world,
		frame,
		colorMode,
		nationMode,
		societyMode,
		religionMode,
		depositsView,
		tradeGoodsView,
		tradeFlowsShown,
		cultureColors,
		religionColors,
		selectedOrganization,
		windVectors,
		parchment,
		month,
		unitSystem,
		provinceName,
	} = input
	return useMemo(() => {
		if (!visible || !world) return null
		return MAP_LEGEND.build({
			world,
			frame,
			colorMode,
			nationMode,
			societyMode,
			religionMode,
			depositsView,
			tradeGoodsView,
			tradeFlowsShown,
			cultureColors,
			religionColors,
			organization: selectedOrganization
				? organizationLegend(selectedOrganization)
				: null,
			maxWindMs:
				windVectors?.windSpeed.reduce(
					(max, speed) => Math.max(max, speed),
					0,
				) ?? null,
			parchment,
			month,
			unitSystem,
			provinceName,
		})
	}, [
		visible,
		world,
		frame,
		colorMode,
		nationMode,
		societyMode,
		religionMode,
		depositsView,
		tradeGoodsView,
		tradeFlowsShown,
		cultureColors,
		religionColors,
		selectedOrganization,
		windVectors,
		parchment,
		month,
		unitSystem,
		provinceName,
	])
}
