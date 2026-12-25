import * as THREE from "three"
import { DISEASE_CATALOG } from "@/model/society/disease"
import { uiDisease as style } from "@/ui/components/tokens"
import type {
	DiseaseHover,
	DiseaseOverlay,
	DiseaseOverlayParams,
	DiseaseProvinceParams,
	DiseaseRgb,
	DiseaseTint,
	EpidemicNameParams,
} from "@/ui/genesis/shared/disease-display/types"

const AFTERMATH_WEIGHT = 0.3

const MIN_ACTIVE_STRENGTH = 0.2

const MIN_TINT = 0.65

const MAX_TINT = 0.9

const AFTERMATH = new THREE.Color(style.aftermath)

const TINTS = DISEASE_CATALOG.archetypes.map(
	({ key }) => new THREE.Color(style.tint[key]),
)

function rgbOf({ r, g, b }: THREE.Color): DiseaseRgb {
	return [r, g, b]
}

/** Strength of the outbreak in a province, rising to its middle and fading as it ends. */
function severity({ frame, province }: DiseaseProvinceParams): number {
	if (frame.provinceDisease[province] < 0) return 0
	const tier = DISEASE_CATALOG.tiers[frame.provinceDiseaseTier[province]]
	const wave = Math.sin(Math.PI * frame.provinceDiseaseProgress[province])
	return (
		tier.peakStrength * (MIN_ACTIVE_STRENGTH + (1 - MIN_ACTIVE_STRENGTH) * wave)
	)
}

function tint({ frame, province }: DiseaseProvinceParams): DiseaseTint {
	const disease = frame.provinceDisease[province]
	if (disease >= 0)
		return {
			color: rgbOf(TINTS[disease]),
			weight: THREE.MathUtils.lerp(
				MIN_TINT,
				MAX_TINT,
				severity({ frame, province }),
			),
		}
	return {
		color: rgbOf(AFTERMATH),
		weight: AFTERMATH_WEIGHT * frame.provinceDiseaseAftermath[province],
	}
}

/** Named after the people it broke out among, such as "Great Varnic Plague". */
function epidemicName({
	frame,
	epidemicId,
}: EpidemicNameParams): string | null {
	const epidemic = frame.epidemics.find(({ id }) => id === epidemicId)
	if (!epidemic) return null
	const culture =
		frame.cultures[frame.provinceCulture[epidemic.originProvince]]?.name
	return [
		DISEASE_CATALOG.tiers[epidemic.tier].name === "apocalyptic"
			? "Great"
			: null,
		culture,
		DISEASE_CATALOG.archetypes[epidemic.diseaseId].name,
	]
		.filter(Boolean)
		.join(" ")
}

function overlay({
	frame,
	world,
}: DiseaseOverlayParams): DiseaseOverlay | null {
	if (!world.provinces) return null
	const tints = Array.from({ length: frame.provinceCount }, (_, province) =>
		tint({ frame, province }),
	)
	if (tints.every(({ weight }) => weight === 0)) return null
	const { regionProvince } = world.provinces
	const provinceSeverity = Float32Array.from(
		{ length: frame.provinceCount },
		(_, province) => severity({ frame, province }),
	)
	const regionTint = new Float32Array(regionProvince.length * 4)
	const regionSeverity = new Float32Array(regionProvince.length)
	const regionEpidemic = new Int32Array(regionProvince.length).fill(-1)
	for (let region = 0; region < regionProvince.length; region++) {
		const province = regionProvince[region]
		if (province < 0) continue
		const { color, weight } = tints[province]
		regionTint.set([weight, ...color], 4 * region)
		regionSeverity[region] = provinceSeverity[province]
		regionEpidemic[region] = frame.provinceEpidemic[province]
	}
	return {
		world,
		regionTint,
		regionSeverity,
		regionEpidemic,
		names: new Map(
			frame.epidemics.map(({ id }) => [
				id,
				epidemicName({ frame, epidemicId: id }) ?? "",
			]),
		),
	}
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
		const name = epidemicName({
			frame,
			epidemicId: frame.provinceEpidemic[province],
		})
		return {
			label: "Disease",
			value: `${name} · ${DISEASE_CATALOG.tiers[tierIndex].label} · ${left} ${left === 1 ? "month" : "months"} left`,
			color: rgbOf(TINTS[disease].clone().convertLinearToSRGB()),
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

export const DISEASE_DISPLAY = {
	tint,
	overlay,
	hover,
}
