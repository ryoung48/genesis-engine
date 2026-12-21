import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import type { AddIntelParams, CategoryParams, DriftParams, EstimateParams, IntelRef, SetIntelParams, UnlockParams } from "@/model/starreach/espionage/intel/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { MATRIX } from "@/model/shared/matrix"
import { HASH } from "@/model/shared/random/hash"
import { RNG } from "@/model/shared/random/rng"
import { TABLES } from "@/model/starreach/tables"
import type { IntelCategory } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.espionage()
const C = TABLE.constants[0]
const CATEGORIES: IntelCategory[] = ["government", "diplomacy", "economy", "technology", "military"]
const UNLOCK = Object.fromEntries(CATEGORIES.map((category) => [category, TABLE.levels.find((row) => row[category] > 0)!.id])) as Record<IntelCategory, number>
const ISD_RESOLUTION = "emperor-isd" // INTEL_FROM_GALACTIC_EMPEROR_HEIGHTENED_SECURITY needs the resolution passed (common/defines/00_defines.txt:1386)
const MAX_LEVEL = TABLE.levels.length - 1
const MONTHS = C.daysPerYear / C.daysPerMonth
const KINDS: { kind: "nap" | "defensive-pact" | "research" | "commercial" | "migration" | "guarantee" | "waystation"; value: number }[] = [
	{ kind: "nap", value: C.intelFromNonAggressionPact },
	{ kind: "commercial", value: C.intelFromCommercialPact },
	{ kind: "guarantee", value: C.intelFromGuarantee },
	{ kind: "research", value: C.intelFromResearchAgreement },
	{ kind: "migration", value: C.intelFromMigrationPact },
	{ kind: "defensive-pact", value: C.intelFromDefensivePact },
	{ kind: "waystation", value: TABLES.nomads().constants[0].intelFromWaystationPact }, // M38 INTEL_FROM_WAYSTATION_PACT, defines:1398
]

function slot({ state, holder, target }: IntelRef): number {
	return RELATIONS.index({ state, holder, target })
}

function of(ref: IntelRef): number {
	return ref.state.espionage.intel[slot(ref)]!
}

function set({ value, ...ref }: SetIntelParams): void {
	ref.state.espionage.intel[slot(ref)] = Math.min(C.intelCap, Math.max(0, value))
}

function add({ amount, ...ref }: AddIntelParams): void {
	set({ ...ref, value: of(ref) + amount })
}

function levelOf(ref: IntelRef): number {
	return Math.min(MAX_LEVEL, Math.floor(of(ref) / (TABLE.levels[0]!.max + 1)))
}

function unlockLevel({ category }: UnlockParams): number {
	return UNLOCK[category]
}

function unlocked({ category, ...ref }: CategoryParams): boolean {
	return levelOf(ref) >= UNLOCK[category]
}

function officeFloor({ state, holder, target }: IntelRef): number {
	const { community } = state
	if (!community.members.includes(target)) return 0
	if (community.emperor.empire === holder) return community.active.some((entry) => entry.id === ISD_RESOLUTION) ? C.intelFromGalacticEmperorHeightenedSecurity : C.intelFromGalacticEmperor
	return community.custodian.empire === holder ? C.intelFromGalacticCustodian : 0
}

function floorOf({ state, holder, target }: IntelRef): number {
	if (!RELATIONS.hasContact({ state, a: holder, b: target })) return 0
	let best = C.intelFromCommunications
	for (const { kind, value } of KINDS) if (value > best && (RELATIONS.holds({ state, kind, from: holder, to: target }) || RELATIONS.holds({ state, kind, from: target, to: holder }))) best = value
	if (state.community.members.includes(holder) && state.community.members.includes(target)) best = Math.max(best, C.intelFromGalacticCommunity)
	best = Math.max(best, officeFloor({ state, holder, target }))
	const subject = state.subjects.find((entry) => (entry.overlord === holder && entry.subject === target) || (entry.overlord === target && entry.subject === holder))
	if (subject !== undefined) best = Math.max(best, subject.overlord === holder ? C.intelFromBeingOverlord : C.intelFromBeingSubject)
	if (RELATIONS.holds({ state, kind: "embassy", from: holder, to: target })) best += C.intelFromEmbassy
	return Math.min(C.intelCap, best + C.intelFromTrustMultiplier * TRUST.of({ state, holder, target }) + SPY_NETWORKS.levelOf({ state, empire: holder, target }))
}

function drift({ state, holder, target, speed }: DriftParams): void {
	if (!RELATIONS.hasContact({ state, a: holder, b: target })) return
	const floor = floorOf({ state, holder, target })
	const current = of({ state, holder, target })
	if (current < floor) set({ state, holder, target, value: Math.min(floor, current + (C.intelYearlyIncrease * speed) / MONTHS) })
	else if (current > floor) set({ state, holder, target, value: Math.max(floor, current - C.intelYearlyDecrease / MONTHS) })
}

function month({ state }: StepParams): void {
	const count = state.galaxy.homes.length
	for (let holder = 0; holder < count; holder++) {
		const speed = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: holder } })["intel-gain-speed"] ?? 0)
		for (let target = 0; target < count; target++) if (holder !== target) drift({ state, holder, target, speed })
	}
}

function estimate({ truth, category, ...ref }: EstimateParams): number {
	const need = UNLOCK[category]
	const level = levelOf(ref)
	if (level >= need) return truth
	const spread = C.estimateError * (1 - level / need)
	const seed = RNG.seedStringToNumber(ref.state.seed)
	const year = Math.floor(ref.state.day / C.daysPerYear)
	const unit = HASH.unit({ seed: HASH.keyed({ seed, key: category }), channel: ref.holder * 4096 + ref.target, salt: year })
	return truth * (1 + spread * (2 * unit - 1))
}

function grow({ state }: StepParams): void {
	state.espionage.intel = MATRIX.growSquare({ values: state.espionage.intel, size: state.galaxy.homes.length - 1, fill: 0 })
}

function init({ state }: StepParams): void {
	state.espionage.intel = new Float64Array(state.galaxy.homes.length ** 2)
}

export const INTEL = { CATEGORIES, of, set, add, levelOf, unlockLevel, unlocked, floorOf, month, estimate, init, grow }
