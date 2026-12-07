import { DISEASE_CATALOG } from "@/model/society/disease"
import type {
	DiseaseHover,
	DiseaseProvinceParams,
	DiseaseRgb,
} from "@/ui/genesis/shared/disease-display/types"

const HEALTHY_LAND: DiseaseRgb = [0.62, 0.6, 0.54]

const AFTERMATH_GREY: DiseaseRgb = [0.25, 0.25, 0.27]

const AFTERMATH_BLEND = 0.25

const MIN_ACTIVE_STRENGTH = 0.5

function mix(from: DiseaseRgb, to: DiseaseRgb, weight: number): DiseaseRgb {
	return [
		from[0] + (to[0] - from[0]) * weight,
		from[1] + (to[1] - from[1]) * weight,
		from[2] + (to[2] - from[2]) * weight,
	]
}

function hue(disease: number): DiseaseRgb {
	const [r, g, b] = DISEASE_CATALOG.archetypes[disease].color
	return [r / 255, g / 255, b / 255]
}

function provinceColor({ frame, province }: DiseaseProvinceParams): DiseaseRgb {
	const disease = frame.provinceDisease[province]
	if (disease >= 0) {
		const tier = DISEASE_CATALOG.tiers[frame.provinceDiseaseTier[province]]
		const wave = Math.sin(Math.PI * frame.provinceDiseaseProgress[province])
		const strength =
			tier.peakStrength *
			(MIN_ACTIVE_STRENGTH + (1 - MIN_ACTIVE_STRENGTH) * wave)
		return mix(HEALTHY_LAND, hue(disease), strength)
	}
	const aftermath = frame.provinceDiseaseAftermath[province]
	return aftermath > 0
		? mix(HEALTHY_LAND, AFTERMATH_GREY, AFTERMATH_BLEND * aftermath)
		: [...HEALTHY_LAND]
}

function hover({
	frame,
	province,
}: DiseaseProvinceParams): DiseaseHover | null {
	const disease = frame.provinceDisease[province]
	if (disease >= 0) {
		const tierIndex = frame.provinceDiseaseTier[province]
		const months = DISEASE_CATALOG.outbreakMonths({ disease, tier: tierIndex })
		const left = Math.max(
			1,
			Math.ceil(months * (1 - frame.provinceDiseaseProgress[province])),
		)
		const name = DISEASE_CATALOG.archetypes[disease].name.toLowerCase()
		return {
			label: "Disease",
			value: `${DISEASE_CATALOG.tiers[tierIndex].label} ${name} · ${left} ${left === 1 ? "month" : "months"} left`,
			color: hue(disease),
		}
	}
	if (frame.provinceDiseaseAftermath[province] > 0)
		return {
			label: "Disease",
			value: "Depopulated by a recent outbreak",
			color: null,
		}
	return null
}

export const DISEASE_DISPLAY = { provinceColor, hover }
