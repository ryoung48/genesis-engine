import { NOMAD_RECOVERY } from "@/model/starreach/nomads/recovery"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_AGREEMENTS } from "@/model/starreach/diplomacy/subjects/agreements"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import { SUBJECT_INTEGRATION } from "@/model/starreach/diplomacy/subjects/integration"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SPECIALISTS } from "@/model/starreach/diplomacy/subjects/specialists"
import { SUBJECT_TAX } from "@/model/starreach/diplomacy/subjects/tax"
import type { CreateRef, EmpireRef, ModeRef, RecordRef, Subject, SubjectOnlyRef, SubjectRef, WarRuleRef } from "@/model/starreach/diplomacy/subjects/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { ModifierEntry } from "@/model/starreach/tables/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const OVERLORD_INFLUENCE_KEY = "influence-income"

function startingLoyalty({ state, overlord, subject, preset }: CreateRef): number {
	const entry = SUBJECT_PRESETS.row({ preset })
	return entry.hasForcedLoyalty ? entry.forcedLoyalty : LOYALTY.clamp(LOYALTY.initial({ state, overlord, subject }) + entry.initialLoyaltyShift) // M34 loyalty_change of the new agreement's terms
}

function create({ state, overlord, subject, preset }: CreateRef): Subject {
	const record: Subject = {
		overlord,
		subject,
		preset,
		specialist: SUBJECT_PRESETS.row({ preset }).specialist,
		loyalty: startingLoyalty({ state, overlord, subject, preset }),
		day: state.day,
		conversion: 0,
		experience: 0,
		level: 0,
		integrating: false,
		integration: 0,
		tribute: {},
		holdings: [],
		newly: 0,
		tithe: false, // M36
		changed: SUBJECT_PRESETS.row({ preset }).firstCooldown ? SUBJECT_AGREEMENTS.cooldownEnd({ day: state.day }) : state.day, // M34
	}
	for (const [from, to] of [[overlord, subject], [subject, overlord]] as const) {
		RELATIONS.remove({ state, kind: "rival", from, to })
		RELATIONS.remove({ state, kind: "closed-borders", from, to })
	}
	SUBJECT_RECORDS.add({ state, record })
	RELATIONS.add({ state, kind: "subject", from: overlord, to: subject })
	NOMAD_RECOVERY.subjected({ state, subject, overlord }) // on_becoming_subject -> nomads.94
	return record
}

function release({ state, subject }: SubjectRef): void {
	const record = SUBJECT_RECORDS.of({ state, subject })
	if (record === undefined) return
	RELATIONS.remove({ state, kind: "subject", from: record.overlord, to: subject })
	SUBJECT_RECORDS.remove({ state, subject })
}

function modeJoins({ mode, offensive }: ModeRef): boolean {
	return mode === "all" || (mode === "defensive" && !offensive) || (mode === "offensive" && offensive)
}

function joinsOverlordWar({ state, subject, offensive }: WarRuleRef): boolean {
	const record = SUBJECT_RECORDS.of({ state, subject })
	return record !== undefined && modeJoins({ mode: SUBJECT_PRESETS.row({ preset: record.preset }).joinsOverlordWars, offensive })
}

function joinsSubjectWar({ state, subject, offensive }: WarRuleRef): boolean {
	const record = SUBJECT_RECORDS.of({ state, subject })
	return record !== undefined && modeJoins({ mode: SUBJECT_PRESETS.row({ preset: record.preset }).joinsSubjectWars, offensive })
}

function canDeclareWar({ state, empire }: EmpireRef): boolean {
	return SUBJECT_RECORDS.of({ state, subject: empire }) === undefined
}

function independenceReady({ state, subject }: SubjectRef): boolean {
	const record = SUBJECT_RECORDS.of({ state, subject })
	return record !== undefined && LOYALTY.independenceReady({ state, record })
}

function entriesOf({ record }: SubjectOnlyRef): ModifierEntry[] {
	return [...SUBJECT_PRESETS.row({ preset: record.preset }).subjectModifiers, ...SPECIALISTS.subjectEffects({ record })]
}

function overlordEntries({ state, record }: RecordRef): ModifierEntry[] {
	const influence = SUBJECT_PRESETS.row({ preset: record.preset }).overlordInfluence
	return [...(influence === 0 ? [] : [{ key: OVERLORD_INFLUENCE_KEY, value: influence }]), ...SPECIALISTS.overlordEffects({ record }), ...HOLDINGS.entries({ state, record })] // M34 holdings
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || state.subjects.length === 0) return {}
	const own = SUBJECT_RECORDS.of({ state, subject: scope.empire })
	const entries = own === undefined ? [] : entriesOf({ record: own })
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: scope.empire })) entries.push(...overlordEntries({ state, record }))
	return TABLES.sumModifiers(entries) as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Subject status", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [SUBJECT_TAX.month, HOLDINGS.month, LOYALTY.month, SPECIALISTS.month, SUBJECT_INTEGRATION.month], // M34 HOLDINGS.month
	generationSteps: [],
}

export const SUBJECTS = {
	registration,
	create,
	release,
	joinsOverlordWar,
	joinsSubjectWar,
	canDeclareWar,
	independenceReady,
	modifierSource,
}
