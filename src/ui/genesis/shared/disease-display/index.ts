import * as THREE from "three"
import { DISEASE_CATALOG } from "@/model/society/disease"
import { uiDisease as style } from "@/ui/components/tokens"
import type {
	DiseaseHover,
	DiseaseOverlay,
	DiseaseOverlayParams,
	DiseaseProvinceParams,
	DiseaseRgb,
	EpidemicNameParams,
} from "@/ui/genesis/shared/disease-display/types"

const AFTERMATH_BLEND = 0.25

const MIN_ACTIVE_STRENGTH = 0.2

const MIN_TINT = 0.55

const HEALTHY = new THREE.Color(style.healthy)

const AFTERMATH = new THREE.Color(style.aftermath)

const SEA = rgbOf(new THREE.Color(style.sea))

const TINTS = DISEASE_CATALOG.archetypes.map(
	({ key }) => new THREE.Color(style.tint[key]),
)

function rgbOf({ r, g, b }: THREE.Color): DiseaseRgb {
	return [r, g, b]
}

function blend(color: THREE.Color, weight: number): DiseaseRgb {
	return rgbOf(HEALTHY.clone().lerp(color, weight))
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

function provinceColor({ frame, province }: DiseaseProvinceParams): DiseaseRgb {
	const disease = frame.provinceDisease[province]
	if (disease >= 0)
		return blend(
			TINTS[disease],
			MIN_TINT + (1 - MIN_TINT) * severity({ frame, province }),
		)
	return blend(
		AFTERMATH,
		AFTERMATH_BLEND * frame.provinceDiseaseAftermath[province],
	)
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
	if (!world.provinces || frame.epidemics.length === 0) return null
	const { regionProvince } = world.provinces
	const provinceSeverity = Float32Array.from(
		{ length: frame.provinceCount },
		(_, province) => severity({ frame, province }),
	)
	const regionSeverity = new Float32Array(regionProvince.length)
	const regionEpidemic = new Int32Array(regionProvince.length).fill(-1)
	for (let region = 0; region < regionProvince.length; region++) {
		const province = regionProvince[region]
		if (province < 0) continue
		regionSeverity[region] = provinceSeverity[province]
		regionEpidemic[region] = frame.provinceEpidemic[province]
	}
	return {
		world,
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
	seaColor: SEA,
	provinceColor,
	overlay,
	hover,
}
