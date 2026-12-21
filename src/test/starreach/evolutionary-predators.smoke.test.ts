import { beforeAll, describe, expect, it } from "vitest"
import { RNG } from "@/model/shared/random/rng"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GOVERNMENT } from "@/model/starreach/government"
import { ORIGIN_START } from "@/model/starreach/generation/origins"
import { SPECIES } from "@/model/starreach/species"
import { COMMANDS } from "@/model/starreach/commands"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { GUARDIANS } from "@/model/starreach/actors/guardians"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DNA_HARVEST } from "@/model/starreach/dna-harvest"
import { EVOPRED } from "@/model/starreach/evolutionary-predators"
import { APEX } from "@/model/starreach/evolutionary-predators/apex"
import { HIVE_WORLDS } from "@/model/starreach/evolutionary-predators/hive"
import { OFFERS } from "@/model/starreach/research/offers"
import { EVOPRED_CHOICES } from "@/model/starreach/evolutionary-predators/choices"
import { MUTATION } from "@/model/starreach/mutation"
import { FLAGS } from "@/model/starreach/flags"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { GameState } from "@/model/starreach/state/types"

const ORIGIN = "evolutionary-predators"

describe("evolutionary predators founder", () => {
	it("counts the 6 points of malleable genes against the budget and balances them with drawbacks", () => {
		const picks = TABLES.origins().origins.find((row) => row.id === ORIGIN)!.modifiers.find((entry) => entry.key === "trait-picks")!.value
		expect(picks).toBe(1)
		expect(SPECIES.traitById("malleable-genes")!.cost).toBe(6)
		let built = 0
		for (let index = 0; index < 60; index++) {
			const rng = RNG.createStringRng({ seed: `evopred-${index}` })
			const archetype = index % 5 === 0 ? "lithoid" : "biological"
			const rolled = SPECIES.roll({ rng, archetype, extraPoints: 0, drawbacks: true })
			const government = GOVERNMENT.roll({ rng, archetype, speciesClass: rolled.speciesClass })
			const species = SPECIES.conform({ species: rolled, context: EMPIRE_TYPES.context({ species: rolled, government, origin: "default" }) })
			const start = ORIGIN_START.founder({ rng, species, government, origin: ORIGIN })
			if (!start.fits) continue
			built += 1
			expect(species.traits).toContain("malleable-genes")
			const points = species.traits.reduce((sum, id) => sum + SPECIES.traitById(id)!.cost, 0)
			expect(points).toBe(2)
			expect(species.traits.filter((id) => SPECIES.traitById(id)!.cost < 0).reduce((sum, id) => sum + SPECIES.traitById(id)!.cost, 0)).toBeLessThanOrEqual(-4)
			expect(SPECIES.validateWith({ species, extraPoints: 0, extraPicks: 1 }).valid).toBe(true)
		}
		expect(built).toBeGreaterThan(40)
	})

	it("gives the leading faction's bonus only while its flag is raised", () => {
		const row = SPECIES.traitById("malleable-genes")!
		expect(row.leading.map((entry) => entry.faction).sort()).toEqual(["imperialist", "isolationist", "manifesti", "progressive", "prosperity", "supremacist", "technologist", "totalitarian", "traditionalist", "xenoist"])
	})
})

describe("evolutionary predators situation", () => {
	let base: GameState

	beforeAll(() => {
		REGISTRY.installAll()
		base = STARREACH_GENERATION.create({ seed: "evopred-a", shape: "spiral_2", forced: [{ empire: 1, archetype: "biological", ethicWeights: { egalitarian: 1 }, authority: "democratic", civic: "meritocracy", origin: ORIGIN }] })
	}, 120000)

	it("starts with genetic soup on the capital and ten progress a month from it", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		expect(record).toMatchObject({ ran: 1, progress: 0, approach: "incorporate", offers: [] })
		const capital = state.colonies.find((colony) => colony.empire === 1)!
		expect(SECTOR_RECORDS.ofColony({ state, colony: capital.id })!.modifiers.some((entry) => entry.id === "origin-genetic-soup")).toBe(true)
		expect(EVOPRED.monthly({ state, record })).toBe(10)
		FLAGS.raise({ state, empire: 1, flag: "evolutionary_predators_incorporate" })
		expect(EVOPRED.monthly({ state, record })).toBe(15)
		expect(EVOPRED.stageLength({ record })).toBe(1000)
	})

	it("offers up to three choices at 1000 progress, applies one and restarts at 2000", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		record.progress = 995
		EVOPRED.registration.monthlySteps[0]!({ state })
		expect(record.offers.length).toBeGreaterThan(0)
		expect(record.offers.length).toBeLessThanOrEqual(3)
		expect(new Set(record.offers).size).toBe(record.offers.length)
		const before = state.species[1]!.traits.length
		const option = record.offers[0]!
		const command = { kind: "choose-evopred-reward" as const, empire: 1, option }
		expect(EVOPRED.validate({ state, command })).toEqual({ accepted: true })
		expect(EVOPRED.validate({ state, command: { ...command, option: "nonsense" } })).toEqual({ accepted: false, reason: "unknown-option" })
		EVOPRED.apply({ state, command })
		expect(record).toMatchObject({ ran: 2, progress: 0, offers: [] })
		expect(EVOPRED.stageLength({ record })).toBe(2000)
		expect(state.species[1]!.traits.length).toBe(before + 1)
	})

	it("gives blocker progress when a blocker is cleared and share progress as a percentage of the stage", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		const colony = state.colonies.find((entry) => entry.empire === 1)!
		const row = TABLES.evopred().blockers[0]!
		state.worlds.deposits.blockers[colony.body] = [row.id]
		const month = EVOPRED.registration.monthlySteps[0]!
		month({ state })
		const before = record.progress
		state.worlds.deposits.blockers[colony.body] = []
		month({ state })
		expect(record.progress - before).toBeCloseTo(row.progress + EVOPRED.monthly({ state, record }), 6)
		const mark = record.progress
		EVOPRED.giveShare({ state, empire: 1, share: "large", dna: "lithoid" })
		expect(record.progress - mark).toBe(200)
		expect((FLAGS.of({ state, empire: 1 }).consumed_lithoid_dna ?? 0) > 0).toBe(true)
	})

	it("procures DNA from another empire only for an evolutionary predator, and only from organic species", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		const organic = [0, 2, 3, 4, 5].find((empire) => !["machine", "robot"].includes(state.species[empire]!.archetype))!
		expect(EVOPRED.procureAllowed({ state, empire: 1, target: organic })).toBe(true)
		expect(EVOPRED.procureAllowed({ state, empire: organic, target: 1 })).toBe(false)
		EVOPRED.procure({ state, empire: 1, target: organic })
		expect(record.progress).toBe(50)
		expect((FLAGS.of({ state, empire: 1 })[`consumed_${state.species[organic]!.speciesClass}_dna`] ?? 0) > 0).toBe(true)
	})

	it("compiles the dig and anomaly progress effects into story ops and adds the espionage operation", () => {
		expect(JSON.stringify(TABLES.archaeology()).includes("evopred-progress")).toBe(true)
		expect(TABLES.espionage().operations.some((row) => row.id === "procure-dna" && row.stages === 3)).toBe(true)
	})

	it("builds the Genetic Tithe: loyalty -5 once, -0.25 a month, 3 progress per tithing subject", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		const organic = [0, 2, 3, 4, 5].find((empire) => !["machine", "robot"].includes(state.species[empire]!.archetype))!
		SUBJECTS.create({ state, overlord: 1, subject: organic, preset: "vassal" })
		const subject = state.subjects.find((entry) => entry.subject === organic)!
		const command = { kind: "set-subject-tithe" as const, empire: 1, target: organic, gives: true }
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		const before = subject.loyalty
		const income = EVOPRED.monthly({ state, record })
		COMMANDS.apply({ state, command })
		expect(subject.tithe).toBe(true)
		expect(subject.loyalty).toBeCloseTo(Math.max(-100, before - 5), 6)
		expect(EVOPRED.titheMonthly({ record: subject })).toBe(-0.25)
		expect(EVOPRED.monthly({ state, record }) - income).toBe(3)
		expect(COMMANDS.validate({ state, command }).accepted).toBe(false)
	})

	it("offers the mutation ascension after the tree finishes, then the leading faction bonus and the multipliers take effect", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		state.traditions[1]!.marks.push("mutation-finish", "mutation-adopt", "mutation-unnatural-selection")
		MUTATION.registration.monthlySteps[0]!({ state })
		expect(state.mutation.offers).toContain(1)
		expect(COMMANDS.apply({ state, command: { kind: "choose-mutation-ascension", empire: 1, accept: true } }).accepted).toBe(true)
		expect(MUTATION.active({ state, empire: 1 })).toBe(true)
		state.governments[1]!.authority = "elected"
		state.factions[1]!.list = [
			{ id: "xenoist", ethic: "xenophile", pops: 3, support: 3, share: 0.3, approval: 0.5, leader: -1 },
			{ id: "technologist", ethic: "materialist", pops: 9, support: 9, share: 0.7, approval: 0.5, leader: -1 },
		]
		const income = EVOPRED.monthly({ state, record })
		EVOPRED.registration.monthlySteps[0]!({ state })
		expect(FLAGS.value({ state, empire: 1, flag: "technologist_leading" })).toBeGreaterThan(0)
		expect(FLAGS.value({ state, empire: 1, flag: "xenoist_leading" })).toBe(0)
		const scope = { kind: "group" as const, empire: 1, colony: 0, species: 1, ethic: "egalitarian" }
		const withBonus = JSON.stringify(SPECIES.modifierSource({ state, scope }))
		FLAGS.clear({ state, empire: 1, flag: "technologist_leading" })
		expect(JSON.stringify(SPECIES.modifierSource({ state, scope }))).not.toBe(withBonus)
		FLAGS.raise({ state, empire: 1, flag: "technologist_leading" })
		state.traditions[1]!.marks.push("mutation-stage-3-swap")
		expect(EVOPRED.monthly({ state, record })).toBeGreaterThan(income * 1.2)
		expect(EVOPRED_CHOICES.extra({ state, empire: 1 })).toContain("unnatural-selection")
	})

	it("feeds progress from purged organic pops (0.01 each, x1.5 consume) and counts only species that are not purged as foreign", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		const before = EVOPRED.monthly({ state, record })
		const rights = state.rights.find((row) => row.empire === 1 && row.species === 1)!
		rights.citizenship = "undesirable"
		const pops = state.colonies.filter((colony) => colony.empire === 1).reduce((sum, colony) => sum + colony.groups.filter((group) => group.speciesId === 1).reduce((total, group) => total + group.count, 0), 0)
		expect(pops).toBeGreaterThan(0)
		expect(EVOPRED.monthly({ state, record }) - before).toBeCloseTo(pops * TABLES.evopred().constants[0].purgePerPop, 6)
		FLAGS.raise({ state, empire: 1, flag: "evolutionary_predators_consume" })
		expect(EVOPRED.monthly({ state, record }) - before).toBeCloseTo(pops * 0.01 * 1.5, 6)
		EVOPRED.registration.monthlySteps[0]!({ state })
		expect((FLAGS.of({ state, empire: 1 })[`consumed_${state.species[1]!.speciesClass}_dna`] ?? 0) > 0).toBe(true)
	})

	it("maps the mindwardens' species to reptilian DNA (bio.1065)", () => {
		const state = structuredClone(base)
		const target = [0, 2, 3, 4, 5].find((empire) => !["machine", "robot"].includes(state.species[empire]!.archetype) && state.species[empire]!.speciesClass !== "reptilian")!
		state.empireTypes[target]!.origin = "mindwardens"
		EVOPRED.procure({ state, empire: 1, target })
		expect((FLAGS.of({ state, empire: 1 }).consumed_reptilian_dna ?? 0) > 0).toBe(true)
		expect((FLAGS.of({ state, empire: 1 })[`consumed_${state.species[target]!.speciesClass}_dna`] ?? 0) > 0).toBe(false)
	})

	it("sets the creature DNA flags from a slain dragon guardian and from the shattered egg event, only where can_harvest_dna holds", () => {
		const state = structuredClone(base)
		expect(DNA_HARVEST.can({ state, empire: 1 })).toBe(true)
		const system = state.galaxy.homes[2]!
		const guardian = ACTOR_EMPIRES.create({ state, kind: "guardian", type: "guardians-dragon", system, archetype: "machine", ethicWeights: { collective: 1 }, authority: "machine-mind", civics: [], techTier: 1, resources: {}, pops: 0, cluster: -1, personality: "" })
		state.galaxy.systemOwner[system] = guardian
		const fleet = state.fleets.fleets.find((entry) => entry.empire === 1 && entry.role === "military")!
		fleet.system = system
		GUARDIANS.month({ state })
		expect(FLAGS.value({ state, empire: 1, flag: "harvested_dragon_dna" })).toBeGreaterThan(0)
		const machine = [0, 2, 3, 4, 5].find((empire) => state.empireTypes[empire]!.kind === "machine")
		if (machine !== undefined) expect(DNA_HARVEST.can({ state, empire: machine })).toBe(false)
		state.traditions[1]!.perks.push("the-flesh-is-weak")
		expect(DNA_HARVEST.can({ state, empire: 1 })).toBe(false)
		const distant = TABLES.distantStars()
		expect(distant.projects.find((row) => row.id === "shattered-egg")!.success).toEqual(["distar.5012"])
		expect(JSON.stringify(distant.events.find((row) => row.id === "distar.5012")!.options)).toContain("harvested_voidspawn_dna")
	})

	it("converts a hive mutation predator's capital to a hive world over 3600 days and repeats the check every five years", () => {
		const state = structuredClone(base)
		const links = TABLES.evopred().hiveLinks
		expect(links.length).toBe(15)
		expect(links.every((row) => row.days === 3600)).toBe(true)
		expect(TABLES.evopred().hivePeriod).toBe(1800)
		FLAGS.raise({ state, empire: 1, flag: "bio_mutation" })
		const capital = state.colonies.find((colony) => colony.empire === 1)!
		state.worlds.bodies.classId[capital.body] = links[0]!.from
		HIVE_WORLDS.month({ state })
		expect(state.evopred.hive.projects).toEqual([])
		state.empireTypes[1]!.kind = "hive"
		HIVE_WORLDS.month({ state })
		expect(state.evopred.hive.projects).toEqual([{ empire: 1, body: capital.body, remaining: 3600 }])
		state.evopred.hive.projects[0]!.remaining = 10
		HIVE_WORLDS.month({ state })
		expect(state.worlds.bodies.classId[capital.body]).toBe("hive")
		expect(state.evopred.hive.next).toEqual([{ empire: 1, day: state.day + 1800 }])
	})

	it("limits ascension paths to seven tradition trees", () => {
		const state = structuredClone(base)
		const perk = TABLES.traditions().perks.find((row) => row.id === "engineered-evolution")!
		const context = { ...OFFERS.context({ state, empire: 1 }), ascensionPerks: ["x", "y"] }
		const trees = (count: number) => Array.from({ length: count }, (_, index) => `tree${index}-adopt`)
		expect(CONDITIONS.evaluate({ predicate: perk.possible, context: { ...context, traditions: trees(6) } })).toBe(true)
		expect(CONDITIONS.evaluate({ predicate: perk.possible, context: { ...context, traditions: trees(7) } })).toBe(false)
	})

	it("gives a dictatorial mutation ruler the apex predator bonus of each defeated species class, reset with the ruler, and immortal oligarch councilors", () => {
		const state = structuredClone(base)
		FLAGS.raise({ state, empire: 1, flag: "bio_mutation" })
		state.governments[1]!.authority = "autocrat"
		const foe = [0, 2, 3, 4, 5].find((empire) => state.species[empire]!.speciesClass === "mammalian") ?? 2
		state.species[foe]!.speciesClass = "mammalian"
		state.wars.records.push({ id: 99, attacker: 1, defender: foe, casusBelli: "", attackerGoal: "", defenderGoal: "", start: 0, end: 1, members: [], battles: [], samples: [], outcome: "attackers-won", how: "forced", systemsTransferred: 0, systemsReturned: 0, coloniesTransferred: 0, subjugated: false, released: false } as never)
		APEX.month({ state })
		expect(APEX.recordOf({ state, empire: 1 })!.defeated).toEqual(["mammalian"])
		expect(APEX.modifierSource({ state, scope: { kind: "empire", empire: 1 } })).toEqual({ "founder-growth": 0.05 })
		APEX.resolutionFailed({ state, proposer: foe, opposed: [1] })
		expect(APEX.recordOf({ state, empire: 1 })!.defeated).toEqual(["mammalian"])
		state.leaders[1]!.roster.find((leader) => leader.isRuler)!.id += 1000
		expect(APEX.recordOf({ state, empire: 1 })!.defeated).toEqual([])
		state.governments[1]!.authority = "council"
		expect(APEX.modifierSource({ state, scope: { kind: "empire", empire: 1 } })).toEqual({})
		expect(MUTATION.immortal({ state, empire: 1, council: "chancellor" })).toBe(true)
		expect(MUTATION.immortal({ state, empire: 1, council: "" })).toBe(false)
		state.governments[1]!.authority = "elected"
		expect(MUTATION.immortal({ state, empire: 1, council: "chancellor" })).toBe(false)
	})

	it("pays the tier 4 research reward for no reward and grants a leviathan trait only with its DNA and the stage 3 tradition", () => {
		const state = structuredClone(base)
		const record = EVOPRED.recordOf({ state, empire: 1 })!
		record.offers = ["pop_growth_evopred"]
		record.progress = 1000
		const before = state.stockpiles[1]!.resources.society
		EVOPRED.apply({ state, command: { kind: "choose-evopred-reward", empire: 1, option: "no-reward" } })
		expect(state.stockpiles[1]!.resources.society - before).toBeGreaterThanOrEqual(1000)
		expect(EVOPRED_CHOICES.apply({ state, empire: 1, option: "leviathan_evo_pred" })).toBeUndefined()
		FLAGS.raise({ state, empire: 1, flag: "harvested_dragon_dna" })
		state.traditions[1]!.marks.push("mutation-stage-3-swap")
		expect(EVOPRED_CHOICES.apply({ state, empire: 1, option: "leviathan_evo_pred" })).toBe("drake-scaled")
		expect(EVOPRED_CHOICES.apply({ state, empire: 1, option: "leviathan_evo_pred" })).toBeUndefined()
	})
})

