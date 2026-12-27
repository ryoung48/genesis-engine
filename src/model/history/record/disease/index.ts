import type {
	OutbreakFrameFields,
	OutbreakFrameParams,
} from "@/model/history/record/disease/types"
import type {
	EpidemicFrame,
	PartitionRow,
} from "@/model/history/world-frame/types"
import { DISEASE_CATALOG } from "@/model/society/disease"

const AFTERMATH_MORTALITY_MIN = 0.1

const AFTERMATH_MS = 5 * 365 * 86_400_000

function rows(): PartitionRow[] {
	return DISEASE_CATALOG.archetypes.map((archetype, id) => ({
		id,
		key: archetype.key,
		name: archetype.name,
		color: archetype.color,
	}))
}

function frameFields({
	outbreaks,
	provinceMap,
	count,
	timeMs,
}: OutbreakFrameParams): OutbreakFrameFields {
	const provinceDisease = new Int32Array(count).fill(-1)
	const provinceDiseaseTier = new Uint8Array(count)
	const provinceEpidemic = new Int32Array(count).fill(-1)
	const provinceDiseaseProgress = new Float32Array(count)
	const provinceDiseaseAftermath = new Float32Array(count)
	const epidemics = new Map<number, EpidemicFrame>()
	const activeMortality = new Float32Array(count)
	for (const outbreak of outbreaks) {
		if (outbreak.startMs > timeMs) break
		const province = provinceMap.realIdToCompact.get(
			String(outbreak.provinceId),
		)
		if (province === undefined) continue
		if (!epidemics.has(outbreak.epidemicId))
			epidemics.set(outbreak.epidemicId, {
				id: outbreak.epidemicId,
				diseaseId: outbreak.diseaseId,
				tier: outbreak.tier,
				originProvince: province,
			})
		if (timeMs < outbreak.endMs) {
			if (outbreak.mortality <= activeMortality[province]) continue
			activeMortality[province] = outbreak.mortality
			provinceDisease[province] = outbreak.diseaseId
			provinceDiseaseTier[province] = outbreak.tier
			provinceEpidemic[province] = outbreak.epidemicId
			provinceDiseaseProgress[province] =
				(timeMs - outbreak.startMs) / (outbreak.endMs - outbreak.startMs)
			continue
		}
		if (outbreak.mortality < AFTERMATH_MORTALITY_MIN) continue
		const fade = 1 - (timeMs - outbreak.endMs) / AFTERMATH_MS
		if (fade > provinceDiseaseAftermath[province])
			provinceDiseaseAftermath[province] = fade
	}
	for (let province = 0; province < count; province++)
		if (provinceDisease[province] >= 0) provinceDiseaseAftermath[province] = 0
	const visible = new Set(provinceEpidemic)
	return {
		provinceDisease,
		provinceDiseaseTier,
		provinceEpidemic,
		provinceDiseaseProgress,
		provinceDiseaseAftermath,
		epidemics: [...epidemics.values()].filter(({ id }) => visible.has(id)),
	}
}

export const OUTBREAK_FRAME = { rows, frameFields }
