import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { IntegrateRef } from "@/model/starreach/diplomacy/subjects/integration/types"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { RecordRef, SubjectRef, SubjectRejection, SubjectResult } from "@/model/starreach/diplomacy/subjects/types"
import { COLONY } from "@/model/starreach/colonies"
import { RELIC } from "@/model/starreach/relics"
import { SECTORS } from "@/model/starreach/sectors"
import { TABLES } from "@/model/starreach/tables"
import { TRANSFER } from "@/model/starreach/territory/transfer"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.subjects().constants[0]

function refuse(reason: SubjectRejection): SubjectResult {
	return { accepted: false, reason }
}

function cost({ state, subject }: SubjectRef): number {
	const colonies = state.colonies.filter((colony) => colony.empire === subject)
	const pops = colonies.reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
	return CONSTANTS.subjectIntegrationCostBase + CONSTANTS.subjectIntegrationCostPerPop * pops + CONSTANTS.subjectIntegrationCostPerPlanet * colonies.length
}

function validate({ state, overlord, subject }: IntegrateRef): SubjectResult {
	const record = SUBJECT_RECORDS.of({ state, subject })
	if (record === undefined || record.overlord !== overlord) return refuse("not-subject")
	if (!SUBJECT_PRESETS.row({ preset: record.preset }).integrable) return refuse("not-integrable")
	if (record.integrating) return refuse("integrating")
	if (state.day - record.day < CONSTANTS.integrateSubjectMinDays) return refuse("too-soon")
	const busy = SUBJECT_RECORDS.ofOverlord({ state, overlord }).filter((entry) => entry.integrating).length
	return busy >= CONSTANTS.subjectsIntegrationCap ? refuse("integration-busy") : { accepted: true }
}

function start({ state, subject }: SubjectRef): void {
	const record = SUBJECT_RECORDS.of({ state, subject })!
	record.integrating = true
	record.integration = 0
}

function absorb({ state, record }: RecordRef): void {
	RELIC.integrate({ state, from: record.subject, to: record.overlord })
	TRANSFER.empire({ state, from: record.subject, to: record.overlord })
	SECTORS.rebuild({ state })
	RELATIONS.remove({ state, kind: "subject", from: record.overlord, to: record.subject })
	SUBJECT_RECORDS.remove({ state, subject: record.subject })
}

function month({ state }: StepParams): void {
	for (const record of [...state.subjects]) {
		if (!record.integrating) continue
		record.integration += CONSTANTS.subjectIntegrationBaseProgress
		if (record.integration >= cost({ state, subject: record.subject })) absorb({ state, record })
	}
}

export const SUBJECT_INTEGRATION = { cost, validate, start, month }
