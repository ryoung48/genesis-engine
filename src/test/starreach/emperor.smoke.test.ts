import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CRISIS_DECLARATION } from "@/model/starreach/crisis-declaration"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { EMPEROR_DEFENCE } from "@/model/starreach/diplomacy/community/emperor/defence"
import { REBELLION } from "@/model/starreach/diplomacy/community/emperor/rebellion"
import { REBELLION_OUTCOME } from "@/model/starreach/diplomacy/community/emperor/rebellion/outcome"
import { WAR } from "@/model/starreach/war"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { PRIVILEGES } from "@/model/starreach/diplomacy/community/emperor/privileges"
import { INTEL } from "@/model/starreach/espionage/intel"
import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { TARGETS } from "@/model/starreach/diplomacy/community/targets"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OFFERS } from "@/model/starreach/research/offers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"
import { MODIFIERS } from "@/model/starreach/modifiers"

const CONSTANTS = TABLES.community().constants[0]
const GROUP = [0, 1, 2, 3]

function holds({ state, empire, predicate }: { state: GameState; empire: number; predicate: Parameters<typeof CONDITIONS.evaluate>[0]["predicate"] }): boolean {
	return CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire }) })
}

describe("galactic emperor", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "emperor-1", sources: [] })
		for (const empire of GROUP) state.governments[empire]!.civics = []
		for (const a of GROUP) for (const b of GROUP) if (a < b) RELATIONS.meet({ state, a, b })
		MEMBERSHIP.found({ state, group: GROUP })
		state.community.councilSize = 3
		OFFICES.appoint({ state, empire: 1 })
		state.community.active.push({ id: "custodian-united-front", proposer: 1, day: 0, target: -1 })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("loads the emperor rows that need a target and the authority constants", () => {
		for (const id of ["emperor-imperial-charter", "emperor-revoke-imperial-charter", "emperor-permanent-seat", "emperor-revoke-permanent-seat", "galactic-empire-imperial-crusade"]) expect(RESOLUTIONS.row({ id })).toBeDefined()
		expect(CONSTANTS).toMatchObject({ galacticEmpireBaseAuthority: 100, galacticEmpireMaxAuthority: 200 })
	})

	it("crowns the custodian: office ends, authority 100, 250 influence, custodian resolutions become the emperor's", () => {
		const before = state.stockpiles[1]!.resources.influence
		state.community.floor = { id: "custodian-form-empire", proposer: 1, day: state.day, endDay: state.day, vetoer: -1, target: -1, votes: [] }
		ENACTMENT.run({ state, effects: RESOLUTIONS.row({ id: "custodian-form-empire" })!.effects, target: -1 })
		expect(state.community.emperor).toMatchObject({ empire: 1, authority: 100, charter: -1 })
		expect(OFFICES.custodian({ state })).toBe(OFFICES.NONE)
		expect(state.stockpiles[1]!.resources.influence - before).toBe(250)
		const ids = state.community.active.map((entry) => entry.id)
		expect(ids).toContain("emperor-by-election")
		expect(ids).toContain("emperor-united-front")
		expect(ids).not.toContain("custodian-united-front")
		expect(holds({ state, empire: 1, predicate: { op: "is-emperor", value: true } })).toBe(true)
		expect(holds({ state, empire: 2, predicate: { op: "has-emperor", value: true } })).toBe(true)
		expect(holds({ state, empire: 2, predicate: { op: "is-emperor", value: true } })).toBe(false)
	})

	it("keeps imperial authority between 0 and 200 and reads it in conditions", () => {
		EMPEROR.rise({ state, empire: 1 })
		EMPEROR.addAuthority({ state, amount: 500 })
		expect(state.community.emperor.authority).toBe(200)
		EMPEROR.addAuthority({ state, amount: -1000 })
		expect(state.community.emperor.authority).toBe(0)
		EMPEROR.addAuthority({ state, amount: 140 })
		expect(holds({ state, empire: 2, predicate: { op: "imperial-authority", cmp: ">=", value: 140 } })).toBe(true)
		expect(holds({ state, empire: 2, predicate: { op: "imperial-authority", cmp: ">=", value: 141 } })).toBe(false)
	})

	it("targets the permanent seat at councilors but not the emperor, the charter at megacorp members, the crusade at outsiders", () => {
		EMPEROR.rise({ state, empire: 1 })
		state.community.council = [0, 1, 2]
		expect(TARGETS.valid({ state, proposer: 1, rule: "seat", target: 1 })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 1, rule: "seat", target: 2 })).toBe(true)
		expect(TARGETS.valid({ state, proposer: 1, rule: "crusade", target: 2 })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 1, rule: "crusade", target: 4 })).toBe(true)
		expect(TARGETS.valid({ state, proposer: 1, rule: "revoke-charter", target: 2 })).toBe(false)
		ENACTMENT.run({ state, effects: [{ kind: "charter", value: true }], target: 2 })
		expect(state.community.emperor.charter).toBe(2)
		expect(TARGETS.valid({ state, proposer: 1, rule: "revoke-charter", target: 2 })).toBe(true)
	})

	it("declares an imperial crusade: the emperor attacks the outsider and members join its side", () => {
		EMPEROR.rise({ state, empire: 1 })
		RELATIONS.meet({ state, a: 1, b: 4 })
		ENACTMENT.run({ state, effects: [{ kind: "crusade", value: true }], target: 4 })
		CRISIS_DECLARATION.month({ state })
		const war = state.wars.active.find((entry) => entry.attackerGoal === "imperial-crusade")!
		expect(war).toBeDefined()
		expect(war.defender).toBe(4)
		expect(holds({ state, empire: 1, predicate: { op: "crusade-running", value: true } })).toBe(true)
		const row = RESOLUTIONS.row({ id: "galactic-empire-imperial-crusade" })!
		expect(CONDITIONS.evaluate({ predicate: row.potential, context: OFFERS.context({ state, empire: 1 }) })).toBe(false)
	})

	it("takes the imperial authority and the sovereign civic, and gives them back when the Imperium falls", () => {
		const regular = defaultEmpire({ state, kind: "regular" })
		state.governments[regular]!.ethics = ["order"]
		const before = structuredClone(state.governments[regular]!)
		const envoys = MODIFIERS.of({ state, scope: { kind: "empire", empire: regular } })["envoys"] ?? 0
		EMPEROR.rise({ state, empire: regular })
		const crowned = state.governments[regular]!
		expect(crowned.authority).toBe("dynastic")
		expect(crowned.civics).toContain("galactic-sovereign")
		expect(crowned.ethics).toContain("fanatic-order")
		expect(crowned.ethics.filter((id) => id === "equality" || id === "fanatic-equality")).toEqual([])
		expect(crowned.name).toBe("Imperial Domain")
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire: regular } })["envoys"] ?? 0) - envoys).toBe(1)
		EMPEROR.fall({ state, restore: true })
		const restored = state.governments[regular]!
		expect({ name: restored.name, ethics: restored.ethics, authority: restored.authority, civics: restored.civics }).toEqual({ name: before.name, ethics: before.ethics, authority: before.authority, civics: before.civics })
		expect(state.community.emperor.empire).toBe(EMPEROR.NONE)
		expect(state.community.councilSize).toBe(0)
	})

	it("gives a gestalt emperor only the civic and a megacorp emperor the corporate sovereign civic", () => {
		const hive = defaultEmpire({ state, kind: "hive" })
		const authority = state.governments[hive]!.authority
		EMPEROR.rise({ state, empire: hive })
		expect(state.governments[hive]!.authority).toBe(authority)
		expect(state.governments[hive]!.civics).toContain("galactic-sovereign")
		EMPEROR.fall({ state, restore: true })
		const corporate = defaultEmpire({ state, kind: "megacorp" })
		EMPEROR.rise({ state, empire: corporate })
		expect(state.governments[corporate]!.civics).toContain("galactic-sovereign-megacorp")
		expect(state.governments[corporate]!.authority).toBe("dynastic")
		EMPEROR.fall({ state, restore: false })
		expect(state.governments[corporate]!.civics).toContain("galactic-sovereign-megacorp")
	})

	it("sparks a galactic rebellion: members take sides, rebels leave the community and the civil war starts", () => {
		const members = [0, 1, 2, 3]
		EMPEROR.rise({ state, empire: 1 })
		state.community.emperor.authority = 40
		expect(REBELLION.sparkAllowed({ state, empire: 2, target: 1 })).toBe(true)
		expect(REBELLION.sparkAllowed({ state, empire: 1, target: 1 })).toBe(false)
		REBELLION.spark({ state, rebel: 2 })
		expect(REBELLION.held({ state, empire: 2, flag: "empire_rebel" })).toBe(true)
		const war = state.wars.active.find((entry) => entry.attackerGoal === "civil-war-loyalists")!
		expect(war).toBeDefined()
		expect(war.attacker).toBe(1)
		expect(war.defender).toBe(2)
		expect(war.defenderGoal).toBe("civil-war-rebels")
		expect(state.community.members.includes(2)).toBe(false)
		expect(state.community.emperor.authority).toBe(90)
		for (const empire of members.filter((entry) => entry !== 1 && entry !== 2)) {
			const flagged = REBELLION.held({ state, empire, flag: "empire_rebel" }) !== REBELLION.held({ state, empire, flag: "empire_loyalist" })
			expect(flagged).toBe(true)
		}
		expect(REBELLION.sparkAllowed({ state, empire: 3, target: 1 })).toBe(false)
	})

	it("ends the civil war by loyalist victory, rebel victory or status quo", () => {
		EMPEROR.rise({ state, empire: 1 })
		state.community.emperor.authority = 40
		REBELLION.spark({ state, rebel: 2 })
		const war = state.wars.active.find((entry) => entry.attackerGoal === "civil-war-loyalists")!
		WAR_PEACE.settle({ state, war, winner: "attackers", how: "agreed" })
		REBELLION_OUTCOME.month({ state })
		expect(state.community.emperor.authority).toBe(190)
		expect(state.community.members.includes(2)).toBe(true)
		expect(REBELLION.held({ state, empire: 2, flag: "empire_rebel" })).toBe(false)
		expect(state.community.weightEffects.some((effect) => effect.empire === 2 && effect.value < 0)).toBe(true)
		state.community.emperor.authority = 40
		state.wars.truces = []
		REBELLION.spark({ state, rebel: 3 })
		const second = state.wars.active.find((entry) => entry.attackerGoal === "civil-war-loyalists")!
		WAR_PEACE.settle({ state, war: second, winner: "defenders", how: "agreed" })
		REBELLION_OUTCOME.month({ state })
		expect(state.community.emperor.empire).toBe(EMPEROR.NONE)
		expect(state.governments[1]!.civics).not.toContain("galactic-sovereign")
		expect(state.community.members.includes(3)).toBe(true)
	})

	it("asks the emperor to defend a member attacked by an outsider", () => {
		EMPEROR.rise({ state, empire: 1 })
		RELATIONS.meet({ state, a: 4, b: 2 })
		state.community.warsSeen = state.wars.nextId
		WAR.apply({ state, command: { kind: "declare-war", empire: 4, target: 2, goal: "conquest" } })
		EMPEROR_DEFENCE.month({ state })
		const change = state.community.emperor.authority - CONSTANTS.galacticEmpireBaseAuthority
		expect([CONSTANTS.defendAuthority, CONSTANTS.abandonAuthority]).toContain(change)
		const joined = state.wars.active[0]!.participants.some((entry) => entry.empire === 1)
		expect(joined).toBe(change > 0)
		EMPEROR_DEFENCE.month({ state })
		expect(state.community.emperor.authority - CONSTANTS.galacticEmpireBaseAuthority).toBe(change)
	})

	it("turns custodian GDF and galpol resolutions into the armada and the ISD with its modifiers and intel floor", () => {
		state.community.active.push({ id: "custodian-gdf", proposer: 1, day: 0, target: -1 }, { id: "custodian-expand-gdf", proposer: 1, day: 0, target: -1 }, { id: "custodian-galpol", proposer: 1, day: 0, target: -1 })
		state.community.floor = { id: "custodian-form-empire", proposer: 1, day: state.day, endDay: state.day, vetoer: -1, target: -1, votes: [] }
		ENACTMENT.run({ state, effects: RESOLUTIONS.row({ id: "custodian-form-empire" })!.effects, target: -1 })
		const ids = state.community.active.map((entry) => entry.id)
		for (const id of ["emperor-imperial-armada", "emperor-expand-ia", "emperor-isd"]) expect(ids).toContain(id)
		for (const id of ["custodian-gdf", "custodian-expand-gdf", "custodian-galpol"]) expect(ids).not.toContain(id)
		expect(PRIVILEGES.heightened({ state, empire: 1 })).toBe(true)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: 1 } })["intel-encryption"]).toBe(4)
		const before = INTEL.floorOf({ state, holder: 1, target: 2 })
		expect(before).toBeGreaterThanOrEqual(TABLES.espionage().constants[0].intelFromGalacticEmperorHeightenedSecurity)
	})

	it("counts concession ports of the charter holder into the energy tiers and lets the charter holder build them", () => {
		EMPEROR.rise({ state, empire: 1 })
		ENACTMENT.run({ state, effects: RESOLUTIONS.row({ id: "emperor-imperial-charter" })!.effects, target: 2 })
		expect(state.community.emperor.charter).toBe(2)
		const office = { id: 0, owner: 2, colony: 0, building: "imperial-concession-port", buildLeft: 0, value: 0, legal: true, since: 0, closeDay: -1 }
		state.branchOffices.offices = Array.from({ length: 5 }, (_, index) => ({ ...office, id: index, colony: index }))
		expect(PRIVILEGES.ports({ state })).toBe(5)
		expect(PRIVILEGES.tier({ state })).toBe(3)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: 1 } })["energy-income"]).toBe(30)
		const needs = TABLES.branchOffices().buildings.find((row) => row.id === "imperial-concession-port")!.ownerNeeds
		expect(BRANCH_OFFICE_FOOTPRINT.atom({ state, office: state.branchOffices.offices[0]!, atoms: needs })).toBe(true)
		expect(BRANCH_OFFICE_FOOTPRINT.atom({ state, office: { ...office, owner: 3 }, atoms: needs })).toBe(false)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: 2 } })["branch-office-value"]).toBeCloseTo(0.1)
	})

	it("ends wars between members when Pax Galactica passes and forbids new ones", () => {
		EMPEROR.rise({ state, empire: 1 })
		WAR.apply({ state, command: { kind: "declare-war", empire: 2, target: 3, goal: "conquest" } })
		expect(state.wars.active.length).toBe(1)
		expect(CASUS_BELLI.validate({ state, attacker: 2, defender: 3, goal: "humiliation" })).not.toBe("pax-galactica")
		ENACTMENT.run({ state, effects: RESOLUTIONS.row({ id: "emperor-pax-galactica" })!.effects, target: -1 })
		state.community.active.push({ id: "emperor-pax-galactica", proposer: 1, day: state.day, target: -1 })
		REBELLION_OUTCOME.registration.monthlySteps[0]!({ state } as never)
		expect(state.wars.active.length).toBe(0)
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: 3, goal: "conquest" })).toBe("pax-galactica")
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: 1, goal: "conquest" })).toBe("against-emperor")
		expect(state.community.emperor.empire).toBe(1)
	})

	it("weighs the dropped proposals: syndicate branch office, overlord emperor, Great Khan satrapies", () => {
		for (const id of ["custodian-galpol", "custodian-disband-galpol", "emperor-isd"]) expect(JSON.stringify(RESOLUTIONS.row({ id })!.weight)).toContain("syndicate-office")
		expect(RESOLUTIONS.row({ id: "emperor-abolish-council" })!.weight.modifiers.length).toBe(2)
		expect(JSON.stringify(RESOLUTIONS.row({ id: "galactic-focus-crisis-greatkhan" })!.weight)).toContain("khan-satrapies")
	})
})
