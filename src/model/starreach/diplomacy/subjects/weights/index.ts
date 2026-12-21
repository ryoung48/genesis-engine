import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { PresetWeightRef, WeightRef } from "@/model/starreach/diplomacy/subjects/weights/types"
import type { SubjectWeightModifier } from "@/model/starreach/tables/types"

const FANATIC_PREFIX = "fanatic-"

function hasEthic({ state, empire, ethic }: { state: WeightRef["state"]; empire: number; ethic: string }): boolean {
	const ethics = state.governments[empire]!.ethics
	return ethics.includes(ethic) || ethics.includes(FANATIC_PREFIX + ethic)
}

function hasRivals({ state, empire }: { state: WeightRef["state"]; empire: number }): boolean {
	return state.relations.relations.some((relation) => relation.kind === "rival" && relation.from === empire)
}

function applies({ state, holder, overlord, candidate, modifier }: Omit<WeightRef, "weight"> & { modifier: SubjectWeightModifier }): boolean {
	const candidateRecord = SUBJECT_RECORDS.of({ state, subject: candidate })
	switch (modifier.kind) {
		case "ethic":
			return hasEthic({ state, empire: holder, ethic: modifier.value })
		case "has-rivals":
			return hasRivals({ state, empire: holder })
		case "holds-not-candidate":
			return SUBJECT_RECORDS.ofOverlord({ state, overlord }).some((record) => record.specialist === modifier.value) && candidateRecord?.specialist !== modifier.value
		case "candidate-specialist":
			return candidateRecord?.specialist === modifier.value
	}
}

function evaluate({ state, holder, overlord, candidate, weight }: WeightRef): number {
	let value = weight.base
	for (const modifier of weight.modifiers) {
		if (applies({ state, holder, overlord, candidate, modifier })) value = value * modifier.factor + modifier.add
	}
	return value
}

function ofOverlord({ state, overlord, subject, preset }: PresetWeightRef): number {
	return evaluate({ state, holder: overlord, overlord, candidate: subject, weight: SUBJECT_PRESETS.row({ preset }).overlordWeight })
}

function ofSubject({ state, overlord, subject, preset }: PresetWeightRef): number {
	return evaluate({ state, holder: subject, overlord, candidate: subject, weight: SUBJECT_PRESETS.row({ preset }).subjectWeight })
}

export const SUBJECT_WEIGHTS = { ofOverlord, ofSubject }
