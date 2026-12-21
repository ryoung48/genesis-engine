import { afterAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { COUNCIL } from "@/model/starreach/politics/council"
import { OFFERS } from "@/model/starreach/research/offers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const PATH_PERKS = ["engineered-evolution", "mind-over-matter", "the-flesh-is-weak", "synthetic-evolution", "synthetic-age", "organo-machine-interfacing", "organo-machine-interfacing-assimilator"]
const MANY_SLOTS: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "ascension-slots": 20 } : {})
let EMPIRE = 0
const EARLY_PERKS = TABLES.traditions().perks.filter((perk) => !PATH_PERKS.includes(perk.id)).slice(0, 2).map((perk) => perk.id)

function game(): GameState {
	const state = quietGame({ seed: "track-c-1", sources: [MANY_SLOTS] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	state.stockpiles[EMPIRE]!.resources.unity = 1e9
	state.stockpiles[EMPIRE]!.resources.energy = 1e9
	state.traditions[EMPIRE]!.perks.push(...EARLY_PERKS)
	return state
}

function adopt(state: GameState, tree: string) {
	return COMMANDS.apply({ state, command: { kind: "adopt-tradition", empire: EMPIRE, tree } })
}

function takePerk(state: GameState, perk: string) {
	return COMMANDS.apply({ state, command: { kind: "take-ascension-perk", empire: EMPIRE, perk } })
}

function holds({ state, predicate }: { state: GameState; predicate: Parameters<typeof CONDITIONS.evaluate>[0]["predicate"] }): boolean {
	return CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire: EMPIRE }) })
}

afterAll(resetRegistry)

describe("starreach tech track C", () => {
	it("a path perk unlocks its tradition tree", () => {
		const state = game()
		expect(adopt(state, "purity")).toEqual({ accepted: false, reason: "tree-unavailable" })
		expect(takePerk(state, "engineered-evolution")).toEqual({ accepted: true })
		expect(adopt(state, "purity").accepted).toBe(true)
		const other = game()
		other.techs[EMPIRE]!.push("psionic-theory")
		expect(adopt(other, "psionics-shroud")).toEqual({ accepted: false, reason: "tree-unavailable" })
		expect(takePerk(other, "mind-over-matter")).toEqual({ accepted: true })
		expect(adopt(other, "psionics-shroud").accepted).toBe(true)
	})

	it("path tradition effects change the modifiers", () => {
		const state = game()
		const before = JSON.stringify(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }))
		expect(takePerk(state, "engineered-evolution")).toEqual({ accepted: true })
		state.techs[EMPIRE]!.push("gene-tailoring")
		expect(adopt(state, "mutation")).toEqual({ accepted: true })
		const first = TABLES.traditions().trees.find((tree) => tree.id === "mutation")!.traditions[0]!
		expect(COMMANDS.apply({ state, command: { kind: "take-tradition", empire: EMPIRE, tradition: first } }).accepted).toBe(true)
		expect(JSON.stringify(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }))).not.toBe(before)
	})

	it("psionic theory and a telepath job exist and the psionic traits are modelled", () => {
		const techs = TABLES.technology().techs.map((tech) => tech.id)
		expect(techs).toEqual(expect.arrayContaining(["psionic-theory", "telepathy", "thought-enforcement"]))
		expect(TABLES.economy().jobs.some((job) => job.id === "telepath")).toBe(true)
		expect(TABLES.economy().buildings.some((row) => row.id === "psi-corps")).toBe(true)
		const traits = TABLES.speciesTraits().traits.map((trait) => trait.id)
		expect(traits).toEqual(expect.arrayContaining(["latent-psionic", "psionic"]))
	})

	it("a council agenda launches and awards tech progress", () => {
		const state = game()
		const row = TABLES.council().agendas.find((agenda) => agenda.id === "agenda-flesh-is-weak")!
		expect(row.awards.length).toBeGreaterThan(0)
		state.techs[EMPIRE] = state.techs[EMPIRE]!.filter((id) => !row.awards.includes(id))
		state.traditions[EMPIRE]!.perks = [...EARLY_PERKS, "the-flesh-is-weak"]
		expect(COUNCIL.agendas({ state, empire: EMPIRE }).map((agenda) => agenda.id)).toContain(row.id)
		expect(COMMANDS.apply({ state, command: { kind: "set-agenda", empire: EMPIRE, agenda: row.id } }).accepted).toBe(true)
		state.council[EMPIRE]!.progress = row.cost
		COUNCIL.registration.monthlySteps[0]!({ state })
		expect(state.council[EMPIRE]!.agenda).toBe("")
		expect(state.council[EMPIRE]!.cooldowns[row.id]).toBe(state.day + row.cooldown)
		expect(state.research[EMPIRE]!.banked[row.awards[0]!]).toBeCloseTo(row.awardProgress, 9)
	})

	it("gene traits unlock with their techs", () => {
		const state = game()
		const gated = TABLES.speciesTraits().traits.find((trait) => trait.id === "agrarian")!
		state.techs[EMPIRE] = state.techs[EMPIRE]!.filter((id) => id !== "gene-tailoring")
		expect(holds({ state, predicate: gated.add })).toBe(false)
		state.techs[EMPIRE]!.push("gene-tailoring")
		expect(holds({ state, predicate: gated.add })).toBe(true)
	})

	it("every track C tech is present", () => {
		const techs = TABLES.technology().techs.map((tech) => tech.id)
		expect(techs).toEqual(
			expect.arrayContaining([
				"psionic-theory", "telepathy", "thought-enforcement",
				"covenant-composer", "covenant-cradle", "covenant-eater", "covenant-instrument",
				"epigenetic-triggers", "gene-expressions", "glandular-acclimation", "subdermal-stimulation", "gene-tailoring",
				"gene-banks", "gene-seed-purification", "morphogenetic-field-mastery",
			]),
		)
	})
})
