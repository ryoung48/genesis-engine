import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_INTEGRATION } from "@/model/starreach/diplomacy/subjects/integration"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import { SUBJECT_OFFERS } from "@/model/starreach/diplomacy/subjects/offers"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SPECIALISTS } from "@/model/starreach/diplomacy/subjects/specialists"
import { SUBJECT_TAX } from "@/model/starreach/diplomacy/subjects/tax"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { bordering, quietGame, restore } from "@/test/starreach/fleets-fixture"

const SEED = "subjects-1"
const CONSTANTS = TABLES.subjects().constants[0]
const OVERLORD = 0
const SUBJECT = 1
const OTHER = 2

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function calm({ state }: { state: GameState }): void {
	for (const government of state.governments) government.civics = government.civics.filter((civic) => !RELATIONS.GENOCIDAL_CIVICS.includes(civic))
	for (const government of state.governments) government.ethics = ["order"]
	state.governments[OVERLORD]!.authority = "council"
	state.relations.personalities.fill("balanced")
	state.relations.strength.fill(0)
	for (const set of state.techs) set.length = 0
}

function offer({ state, preset }: { state: GameState; preset: string }): ReturnType<typeof COMMANDS.apply> {
	return apply({ state, command: { kind: "offer-subjugation", empire: OVERLORD, target: SUBJECT, preset } })
}

function strongOverlord({ state }: { state: GameState }): void {
	RELATIONS.meet({ state, a: OVERLORD, b: SUBJECT })
	bordering({ state, a: OVERLORD, b: SUBJECT })
	techs({ state, empire: OVERLORD, count: 10 })
	techs({ state, empire: SUBJECT, count: 10 })
	state.relations.strength[OVERLORD] = 100
	state.relations.strength[SUBJECT] = 1
}

function techs({ state, empire, count }: { state: GameState; empire: number; count: number }): void {
	state.techs[empire] = Array.from({ length: count }, (_, index) => `fixture-tech-${index}`)
}

function made({ state, preset }: { state: GameState; preset: string }): ReturnType<typeof SUBJECTS.create> {
	return SUBJECTS.create({ state, overlord: OVERLORD, subject: SUBJECT, preset })
}

describe("subjects", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		calm({ state })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("starts loyalty from the relation band and power band: relation 2, power 3 gives -75", () => {
		state.relations.strength[OVERLORD] = 5
		state.relations.strength[SUBJECT] = 1
		expect(LOYALTY.relationBand({ opinion: 0 })).toBe(2)
		expect(LOYALTY.powerBand({ ratio: LOYALTY.powerRatio({ state, overlord: OVERLORD, subject: SUBJECT }) })).toBe(3)
		expect(LOYALTY.initial({ state, overlord: OVERLORD, subject: SUBJECT })).toBe(
			CONSTANTS.subjectLoyaltyRelationFactor * 2 -
				CONSTANTS.subjectLoyaltyRelationSubtract +
				CONSTANTS.subjectLoyaltyRelativePowerFactor * 3 -
				CONSTANTS.subjectLoyaltyRelativePowerSubtract,
		)
		expect(LOYALTY.initial({ state, overlord: OVERLORD, subject: SUBJECT })).toBe(-75)
		const shift = SUBJECT_PRESETS.row({ preset: "vassal" }).initialLoyaltyShift
		expect(shift).toBe(-15)
		expect(made({ state, preset: "vassal" }).loyalty).toBe(-75 + shift)
	})

	it("bands relation by the opinion levels and power by the doubling edges, and clamps loyalty at plus or minus 100", () => {
		const bands = [-800, -400, 0, 400, 800].map((opinion) => LOYALTY.relationBand({ opinion }))
		expect(bands).toEqual([0, 1, 2, 3, 4])
		expect([0.1, 0.7, 1.5, 3, 9].map((ratio) => LOYALTY.powerBand({ ratio }))).toEqual([0, 1, 2, 3, 4])
		expect(LOYALTY.clamp(500)).toBe(100)
		expect(LOYALTY.clamp(-500)).toBe(-100)
	})

	it("moves loyalty monthly by 0.01 of the subject's opinion plus the preset's term, and by 5 less while integrating", () => {
		const record = made({ state, preset: "tributary" })
		record.loyalty = 0
		const term = SUBJECT_PRESETS.row({ preset: "tributary" }).monthlyLoyalty
		expect(LOYALTY.monthlyChange({ state, record })).toBeCloseTo(term, 10)
		state.relations.opinions[RELATIONS.index({ state, holder: SUBJECT, target: OVERLORD })]!.push({ modifier: "fixture", value: 100, day: 0, origin: "event" })
		const liked = LOYALTY.monthlyChange({ state, record })
		expect(liked).toBeCloseTo(term + CONSTANTS.subjectMonthlyLoyaltyOpinionMultiplier * 100, 10)
		record.integrating = true
		expect(liked - LOYALTY.monthlyChange({ state, record })).toBeCloseTo(-CONSTANTS.subjectMonthlyLoyaltyIntegration, 10)
		record.integrating = false
		LOYALTY.month({ state })
		expect(record.loyalty).toBeCloseTo(liked, 10)
	})

	it("lets a subject below zero loyalty with at least 1.5 times its overlord's power ask for independence", () => {
		const record = made({ state, preset: "vassal" })
		state.relations.strength[OVERLORD] = 10
		state.relations.strength[SUBJECT] = 20
		record.loyalty = -1
		expect(SUBJECTS.independenceReady({ state, subject: SUBJECT })).toBe(true)
		state.relations.strength[SUBJECT] = 12
		expect(SUBJECTS.independenceReady({ state, subject: SUBJECT })).toBe(false)
		state.relations.strength[SUBJECT] = 20
		record.loyalty = 1
		expect(SUBJECTS.independenceReady({ state, subject: SUBJECT })).toBe(false)
		expect(SUBJECTS.independenceReady({ state, subject: OVERLORD })).toBe(false)
	})

	it("sends the preset's tax share of the subject's net from subject to overlord, and an overlord's subsidy the other way", () => {
		made({ state, preset: "tributary" })
		const subject = state.stockpiles[SUBJECT]!
		const overlord = state.stockpiles[OVERLORD]!
		subject.net.energy = 100
		subject.resources.energy = 500
		const before = { subject: subject.resources.energy, overlord: overlord.resources.energy }
		SUBJECT_TAX.month({ state })
		const share = SUBJECT_PRESETS.row({ preset: "tributary" }).subsidies[0]!.share
		expect(share).toBe(0.3)
		expect(subject.resources.energy).toBeCloseTo(before.subject - 30, 10)
		expect(overlord.resources.energy).toBeCloseTo(before.overlord + 30, 10)
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })!.tribute.energy).toBeCloseTo(30, 10)
		SUBJECT_RECORDS.remove({ state, subject: SUBJECT })
		made({ state, preset: "bulwark" })
		overlord.resources.minerals = 1000
		subject.net.minerals = 50
		const minerals = subject.resources.minerals
		SUBJECT_TAX.month({ state })
		expect(subject.resources.minerals).toBeCloseTo(minerals + 15, 10)
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })!.tribute.minerals).toBeCloseTo(-15, 10)
	})

	it("taxes nothing under a vassal agreement and never more than the subject holds", () => {
		made({ state, preset: "vassal" })
		const subject = state.stockpiles[SUBJECT]!
		subject.net.energy = 100
		const before = state.stockpiles[OVERLORD]!.resources.energy
		SUBJECT_TAX.month({ state })
		expect(state.stockpiles[OVERLORD]!.resources.energy).toBe(before)
		SUBJECT_RECORDS.remove({ state, subject: SUBJECT })
		made({ state, preset: "tributary" })
		subject.resources.energy = 5
		SUBJECT_TAX.month({ state })
		expect(subject.resources.energy).toBe(0)
		expect(state.stockpiles[OVERLORD]!.resources.energy).toBeCloseTo(before + 5, 10)
	})

	it("accepts an offer when the overlord is far stronger and refuses one the target values below zero", () => {
		strongOverlord({ state })
		const accepted = offer({ state, preset: "vassal" })
		expect(accepted).toEqual({ accepted: true })
		expect(SUBJECT_RECORDS.overlordOf({ state, subject: SUBJECT })).toBe(OVERLORD)
		expect(RELATIONS.holds({ state, kind: "subject", from: OVERLORD, to: SUBJECT })).toBe(true)
		SUBJECTS.release({ state, subject: SUBJECT })
		expect(RELATIONS.holds({ state, kind: "subject", from: OVERLORD, to: SUBJECT })).toBe(false)
		state.relations.strength[OVERLORD] = 1
		const refused = offer({ state, preset: "vassal" })
		expect(refused).toEqual({ accepted: false, reason: "refused" })
	})

	it("scores an offer from opinion, attitude, power, pops, distance and ethics", () => {
		strongOverlord({ state })
		const ratio = LOYALTY.powerRatio({ state, overlord: OVERLORD, subject: SUBJECT })
		const power = Math.min(CONSTANTS.vassalizationAcceptancePowerDifferenceMax, (ratio - CONSTANTS.vassalizationAcceptancePowerDifferenceMin) * CONSTANTS.vassalizationAcceptancePowerDifferenceMult)
		const base = SUBJECT_OFFERS.score({ state, overlord: OVERLORD, target: SUBJECT, preset: "vassal" })
		state.relations.opinions[RELATIONS.index({ state, holder: SUBJECT, target: OVERLORD })]!.push({ modifier: "fixture", value: 90, day: 0, origin: "event" })
		const liked = SUBJECT_OFFERS.score({ state, overlord: OVERLORD, target: SUBJECT, preset: "vassal" })
		expect(liked - base).toBeCloseTo(CONSTANTS.negotiateAgreementAcceptanceOpinionFactor * 90 + CONSTANTS.vassalizationAcceptanceAttitudeAlliance - CONSTANTS.vassalizationAcceptanceAttitudeCoexist, 6)
		expect(base).toBeGreaterThan(power - 50)
		state.governments[SUBJECT]!.ethics = ["fanatic-peaceful"]
		const pacifist = SUBJECT_OFFERS.score({ state, overlord: OVERLORD, target: SUBJECT, preset: "vassal" })
		expect(pacifist - liked).toBeCloseTo(-50, 6)
	})

	it("rejects offers that skip contact, target a subject, come from a subject, or name an unknown or ineligible preset", () => {
		expect(offer({ state, preset: "vassal" })).toEqual({ accepted: false, reason: "no-contact" })
		strongOverlord({ state })
		expect(offer({ state, preset: "nonsense" })).toEqual({ accepted: false, reason: "invalid-preset" })
		expect(apply({ state, command: { kind: "offer-subjugation", empire: OVERLORD, target: OVERLORD, preset: "vassal" } })).toEqual({ accepted: false, reason: "same-empire" })
		RELATIONS.add({ state, kind: "war", from: OVERLORD, to: SUBJECT })
		expect(offer({ state, preset: "vassal" })).toEqual({ accepted: false, reason: "at-war" })
		RELATIONS.remove({ state, kind: "war", from: OVERLORD, to: SUBJECT })
		expect(offer({ state, preset: "subsidiary" })).toEqual({ accepted: false, reason: "not-eligible" })
		expect(offer({ state, preset: "vassal" })).toEqual({ accepted: true })
		expect(offer({ state, preset: "tributary" })).toEqual({ accepted: false, reason: "already-subject" })
		RELATIONS.meet({ state, a: SUBJECT, b: OTHER })
		expect(apply({ state, command: { kind: "offer-subjugation", empire: SUBJECT, target: OTHER, preset: "vassal" } })).toEqual({ accepted: false, reason: "is-subject" })
		RELATIONS.meet({ state, a: OTHER, b: OVERLORD })
		state.relations.strength[OTHER] = 1
		expect(apply({ state, command: { kind: "offer-subjugation", empire: OTHER, target: OVERLORD, preset: "vassal" } }).accepted).toBe(false)
		expect(state.log.at(-1)!.kind).toBe("offer-subjugation")
	})

	it("limits presets by tech: protectorate while the subject lags below half the overlord's techs, vassal at 0.4 or more", () => {
		techs({ state, empire: OVERLORD, count: 100 })
		techs({ state, empire: SUBJECT, count: 30 })
		const open = (preset: string) => SUBJECT_PRESETS.eligible({ state, overlord: OVERLORD, subject: SUBJECT, preset })
		expect(open("protectorate")).toBe(true)
		expect(open("vassal")).toBe(false)
		expect(open("tributary")).toBe(false)
		techs({ state, empire: SUBJECT, count: 45 })
		expect(open("protectorate")).toBe(true)
		expect(open("vassal")).toBe(true)
		techs({ state, empire: SUBJECT, count: 60 })
		expect(open("protectorate")).toBe(false)
		expect(open("bulwark")).toBe(true)
		state.governments[OVERLORD]!.authority = "corporate"
		expect(open("subsidiary")).toBe(true)
		expect(open("vassal")).toBe(false)
	})

	it("keeps a protectorate's cheap tech and pays its overlord influence", () => {
		const alone = MODIFIERS.of({ state, scope: { kind: "empire", empire: OVERLORD } })["influence-income"] ?? 0
		made({ state, preset: "protectorate" })
		MODIFIERS.invalidate()
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: SUBJECT } })["tech-cost"]).toBe(-0.8)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: OVERLORD } })["influence-income"]! - alone).toBeCloseTo(0.25, 10)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: OTHER } })["tech-cost"] ?? 0).toBe(0)
	})

	it("converts a specialist subject over the conversion time scaled by ethic, paying influence, then grows it by loyalty", () => {
		state.governments[SUBJECT]!.ethics = ["martial"]
		const record = made({ state, preset: "bulwark" })
		expect(record.specialist).toBe("bulwark")
		expect(SPECIALISTS.speed({ state, subject: SUBJECT, specialist: "bulwark" })).toBe(CONSTANTS.subjectTypeConversionMatchesPreferredEthicSpeedFactor)
		const months = Math.ceil(SPECIALISTS.row({ specialist: "bulwark" }).conversionMonths / CONSTANTS.subjectTypeConversionMatchesPreferredEthicSpeedFactor)
		state.stockpiles[OVERLORD]!.resources.influence = 1000
		for (let i = 0; i < months - 1; i++) SPECIALISTS.month({ state })
		expect(record.level).toBe(0)
		SPECIALISTS.month({ state })
		expect(record.level).toBe(1)
		expect(state.stockpiles[OVERLORD]!.resources.influence).toBe(1000 - months * CONSTANTS.conversionUpkeepInfluence)
		record.loyalty = 100
		SPECIALISTS.month({ state })
		expect(record.experience).toBeCloseTo(CONSTANTS.subjectXpLoyaltyMultiplier * 100, 10)
		record.experience = SPECIALISTS.row({ specialist: "bulwark" }).levels[0]!.experienceNeeded - 1
		SPECIALISTS.month({ state })
		expect(record.level).toBe(2)
		record.experience = SPECIALISTS.row({ specialist: "bulwark" }).levels[1]!.experienceNeeded
		SPECIALISTS.month({ state })
		expect(record.level).toBe(3)
		SPECIALISTS.month({ state })
		expect(record.level).toBe(3)
	})

	it("slows conversion for an opposed ethic and speeds it for a fanatic one", () => {
		state.governments[SUBJECT]!.ethics = ["peaceful"]
		expect(SPECIALISTS.speed({ state, subject: SUBJECT, specialist: "bulwark" })).toBe(CONSTANTS.subjectTypeConversionOppositeEthicSpeedFactor)
		state.governments[SUBJECT]!.ethics = ["fanatic-peaceful"]
		expect(SPECIALISTS.speed({ state, subject: SUBJECT, specialist: "bulwark" })).toBe(CONSTANTS.subjectTypeConversionFanaticOppositeEthicSpeedFactor)
		state.governments[SUBJECT]!.ethics = ["fanatic-martial"]
		expect(SPECIALISTS.speed({ state, subject: SUBJECT, specialist: "bulwark" })).toBe(CONSTANTS.subjectTypeConversionMatchesFanaticPreferredEthicSpeedFactor)
		state.governments[SUBJECT]!.ethics = ["order"]
		expect(SPECIALISTS.speed({ state, subject: SUBJECT, specialist: "bulwark" })).toBe(CONSTANTS.subjectTypeConversionNoPreferredEthicSpeedFactor)
	})

	it("applies a converted specialist's level modifiers to the subject and its overlord's bonuses to the overlord", () => {
		const record = made({ state, preset: "scholarium" })
		const base = MODIFIERS.of({ state, scope: { kind: "empire", empire: SUBJECT } })
		record.level = 1
		MODIFIERS.invalidate()
		const first = MODIFIERS.of({ state, scope: { kind: "empire", empire: SUBJECT } })
		const row = SPECIALISTS.row({ specialist: "scholarium" })
		const research = row.levels[0]!.mainModifiers.find((entry) => entry.key === "job-output:researcher:physics")!.value
		expect((first["job-output:researcher:physics"] ?? 0) - (base["job-output:researcher:physics"] ?? 0)).toBeCloseTo(research, 10)
		record.level = 2
		const second = MODIFIERS.of({ state, scope: { kind: "empire", empire: SUBJECT } })
		expect((second["job-output:researcher:physics"] ?? 0) - (base["job-output:researcher:physics"] ?? 0)).toBeCloseTo(row.levels[1]!.mainModifiers.find((entry) => entry.key === "job-output:researcher:physics")!.value, 10)
		const overlord = MODIFIERS.of({ state, scope: { kind: "empire", empire: OVERLORD } })
		SUBJECTS.release({ state, subject: SUBJECT })
		const alone = MODIFIERS.of({ state, scope: { kind: "empire", empire: OVERLORD } })
		expect((overlord["job-output:researcher:physics"] ?? 0) - (alone["job-output:researcher:physics"] ?? 0)).toBeCloseTo(0.1, 10)
	})

	it("reads the war rules of the preset", () => {
		made({ state, preset: "vassal" })
		expect(SUBJECTS.joinsOverlordWar({ state, subject: SUBJECT, offensive: false })).toBe(true)
		expect(SUBJECTS.joinsOverlordWar({ state, subject: SUBJECT, offensive: true })).toBe(false)
		expect(SUBJECTS.joinsSubjectWar({ state, subject: SUBJECT, offensive: false })).toBe(true)
		expect(SUBJECTS.canDeclareWar({ state, empire: SUBJECT })).toBe(false)
		expect(SUBJECTS.canDeclareWar({ state, empire: OVERLORD })).toBe(true)
		SUBJECTS.release({ state, subject: SUBJECT })
		made({ state, preset: "tributary" })
		expect(SUBJECTS.joinsOverlordWar({ state, subject: SUBJECT, offensive: false })).toBe(false)
	})

	it("drops rivalries and closed borders between overlord and subject when the agreement starts", () => {
		RELATIONS.add({ state, kind: "rival", from: OVERLORD, to: SUBJECT })
		RELATIONS.add({ state, kind: "closed-borders", from: SUBJECT, to: OVERLORD })
		made({ state, preset: "vassal" })
		expect(RELATIONS.holds({ state, kind: "rival", from: OVERLORD, to: SUBJECT })).toBe(false)
		expect(RELATIONS.holds({ state, kind: "closed-borders", from: SUBJECT, to: OVERLORD })).toBe(false)
		expect(state.relations.closed[RELATIONS.index({ state, holder: SUBJECT, target: OVERLORD })]).toBe(0)
	})

	it("keeps a subject a separate empire: its systems, colonies and stockpile stay its own", () => {
		const owned = state.galaxy.systemOwner.filter((owner) => owner === SUBJECT).length
		const colonies = state.colonies.filter((colony) => colony.empire === SUBJECT).length
		made({ state, preset: "tributary" })
		expect(state.galaxy.systemOwner.filter((owner) => owner === SUBJECT).length).toBe(owned)
		expect(state.colonies.filter((colony) => colony.empire === SUBJECT).length).toBe(colonies)
		expect(state.stockpiles.length).toBe(state.galaxy.homes.length)
	})

	it("refuses integration of a tributary, before ten years of standing, or twice at once, and lets a vassal integrate", () => {
		made({ state, preset: "tributary" })
		expect(apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })).toEqual({ accepted: false, reason: "not-integrable" })
		SUBJECT_RECORDS.remove({ state, subject: SUBJECT })
		made({ state, preset: "vassal" })
		expect(apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })).toEqual({ accepted: false, reason: "too-soon" })
		expect(apply({ state, command: { kind: "integrate-subject", empire: OTHER, target: SUBJECT } })).toEqual({ accepted: false, reason: "not-subject" })
		state.day += CONSTANTS.integrateSubjectMinDays
		expect(apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })).toEqual({ accepted: true })
		expect(apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })).toEqual({ accepted: false, reason: "integrating" })
	})

	it("integrates over the cost of base, pops and planets at 5 a month, then moves the subject's systems and colonies to the overlord", () => {
		const record = made({ state, preset: "vassal" })
		state.day += CONSTANTS.integrateSubjectMinDays
		const colonies = state.colonies.filter((colony) => colony.empire === SUBJECT)
		const systems = [...state.galaxy.systemOwner.keys()].filter((system) => state.galaxy.systemOwner[system] === SUBJECT)
		const cost = SUBJECT_INTEGRATION.cost({ state, subject: SUBJECT })
		expect(cost).toBeGreaterThan(CONSTANTS.subjectIntegrationCostBase)
		apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })
		const months = Math.ceil(cost / CONSTANTS.subjectIntegrationBaseProgress)
		for (let i = 0; i < months - 1; i++) SUBJECT_INTEGRATION.month({ state })
		expect(record.integration).toBeLessThan(cost)
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })).toBeDefined()
		const outposts = state.stockpiles[OVERLORD]!.outposts + state.stockpiles[SUBJECT]!.outposts
		SUBJECT_INTEGRATION.month({ state })
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })).toBeUndefined()
		expect(RELATIONS.holds({ state, kind: "subject", from: OVERLORD, to: SUBJECT })).toBe(false)
		for (const system of systems) expect(state.galaxy.systemOwner[system]).toBe(OVERLORD)
		for (const colony of colonies) expect(colony.empire).toBe(OVERLORD)
		expect(state.stockpiles[OVERLORD]!.outposts + state.stockpiles[SUBJECT]!.outposts).toBe(outposts)
		expect(state.stockpiles[SUBJECT]!.outposts).toBe(0)
		expect(state.territory.outposts.filter((outpost) => outpost.empire === SUBJECT)).toHaveLength(0)
	})

	it("survives monthly ticks after an integration and a save", () => {
		made({ state, preset: "vassal" })
		state.day += CONSTANTS.integrateSubjectMinDays
		apply({ state, command: { kind: "integrate-subject", empire: OVERLORD, target: SUBJECT } })
		for (let i = 0; i < 80; i++) TICK.month({ state })
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })).toBeUndefined()
		const again = restore(state)
		expect(STATE.hash(again)).toBe(STATE.hash(state))
	})

	it("writes subject records into the saved state and restores them", () => {
		const record = made({ state, preset: "bulwark" })
		record.tribute.minerals = 12
		const loaded = restore(state)
		expect(loaded.subjects).toEqual(state.subjects)
		expect(STATE.hash(loaded)).toBe(STATE.hash(state))
	})
})
