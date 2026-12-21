import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_SECTORS } from "@/model/starreach/ai/sectors"
import { AI_TERRAFORM } from "@/model/starreach/ai/terraform"
import { AI_WORLDS } from "@/model/starreach/ai/worlds"
import { COLONY } from "@/model/starreach/colonies"
import { QUEUE } from "@/model/starreach/colonies/queue"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { BandedClass } from "@/model/starreach/generation/systems/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TERRAFORM } from "@/model/starreach/terraform"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WORLDS } from "@/model/starreach/worlds"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"
import { installQuiet } from "./fleets-fixture"
import { orbitSlack } from "./generation-bands"
import { FORCED, HIVE, MACHINE } from "./gestalt-fixture"

const SEEDS = ["m10b-a", "m10b-b"]
const RICH = 1_000_000
const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row as BandedClass]))
const REGULAR_TEMPLATES = new Set(TABLES.systemTemplates().templates.map((template) => template.id))
const HABITABLE = ["dune", "scrub", "grassland", "jungle", "temperate", "oceanic", "taiga", "glacial", "highland"]
const LINKS = new Map(TABLES.terraform().terraformLinks.map((link) => [link.id, link]))
let bases: ArrayBuffer[] = []

function fresh(seed: number): GameState {
	return STATE.deserialize(bases[seed]!.slice(0))
}

function capital(state: GameState, empire: number): Colony {
	return state.colonies.find((colony) => colony.empire === empire && state.worlds.bodies.homeEmpire[colony.body] === empire)!
}

function stockUp(state: GameState, empire: number): void {
	const stock = state.stockpiles[empire]!.resources
	for (const resource of Object.keys(stock)) stock[resource as keyof typeof stock] = RICH
}

function arrange({ state, empire, classId, perks }: { state: GameState; empire: number; classId: string; perks: string[] }): Colony {
	const colony = capital(state, empire)
	state.worlds.bodies.classId[colony.body] = classId
	state.traditions[empire]!.perks = perks
	state.techs[empire] = [...new Set([...state.techs[empire]!, "climate-restoration", "terrestrial-sculpting", "ecological-adaptation"])]
	stockUp(state, empire)
	return colony
}

function runDays(state: GameState, count: number): void {
	for (let day = 0; day < count; day++) TERRAFORM.day({ state })
}

function lowestHabitable(state: GameState, empire: number): string {
	const species = state.species[empire]!
	return [...HABITABLE].sort(
		(first, second) =>
			SPECIES_HABITABILITY.of({ species, planetClass: first, homeworld: false }) - SPECIES_HABITABILITY.of({ species, planetClass: second, homeworld: false }),
	)[0]!
}

describe("special worlds", () => {
	beforeAll(() => {
		installQuiet({ sources: [] })
		bases = SEEDS.map((seed) => STATE.serialize(STARREACH_GENERATION.create({ seed, shape: "spiral_2", forced: FORCED })))
	})

	afterAll(() => {
		REGISTRY.install({ domains: [] })
	})

	describe("generated volcanic and tomb worlds", () => {
		it("reads the orbit bands, odds and colonizable flags from the class file", () => {
			const volcanic = CLASSES.get("volcanic")!
			const tomb = CLASSES.get("tomb")!
			expect([volcanic.minDistanceFromSun, volcanic.maxDistanceFromSun, volcanic.spawnOdds]).toEqual([40, 80, 0.2])
			expect([tomb.minDistanceFromSun, tomb.maxDistanceFromSun, tomb.spawnOdds]).toEqual([60, 110, 0.15])
			expect(volcanic.colonizable && tomb.colonizable).toBe(true)
		})

		it("generates both classes inside their orbit bands and never generates a made class", () => {
			const counts: Record<string, number> = { volcanic: 0, tomb: 0 }
			for (let seed = 0; seed < SEEDS.length; seed++) {
				const { bodies, systems } = fresh(seed).worlds
				for (let body = 0; body < bodies.count; body++) {
					const id = bodies.classId[body]!
					const row = CLASSES.get(id)!
					if (id === "volcanic" || id === "tomb") {
						counts[id]!++
						if (bodies.parent[body]! >= 0 || !REGULAR_TEMPLATES.has(systems.template[bodies.system[body]!]!)) continue
						expect(bodies.orbit[body]!, `${id} ${body}`).toBeGreaterThanOrEqual(row.minDistanceFromSun!)
						expect(bodies.orbit[body]! - orbitSlack({ template: systems.template[bodies.system[body]!]! }), `${id} ${body}`).toBeLessThanOrEqual(row.maxDistanceFromSun!)
					}
					if (["hive", "machine", "ecumenopolis"].includes(id)) expect(bodies.homeEmpire[body]).toBe(-1)
				}
			}
			expect(counts.volcanic).toBeGreaterThan(0)
			expect(counts.tomb).toBeGreaterThan(0)
			expect(counts.volcanic! / counts.tomb!).toBeGreaterThan(0.5)
			expect(counts.volcanic! / counts.tomb!).toBeLessThan(4)
		})

		it("rates them 0 for species without a preference, and at least 0.5 (volcanic 0.25) for machine species", () => {
			const state = fresh(0)
			const plain = state.species.find((entry) => entry.archetype === "biological" && ((SPECIES.modifiers({ species: entry }) as Record<string, number | undefined>).habitability ?? 0) === 0)!
			for (const classId of ["volcanic", "tomb"]) {
				expect(SPECIES_HABITABILITY.of({ species: plain, planetClass: classId, homeworld: false })).toBe(0)
				expect(SPECIES_HABITABILITY.of({ species: state.species[MACHINE]!, planetClass: classId, homeworld: false })).toBeGreaterThanOrEqual(classId === "volcanic" ? 0.25 : 0.5)
			}
		})
	})

	describe("made classes", () => {
		it("never spawn and give full habitability to every species, except the machine class", () => {
			const state = fresh(0)
			const plain = state.species.find((entry) => entry.archetype === "biological" && ((SPECIES.modifiers({ species: entry }) as Record<string, number | undefined>).habitability ?? 0) === 0)!
			for (const classId of ["hive", "machine", "ecumenopolis"]) expect(CLASSES.get(classId)!.spawnOdds).toBe(0)
			for (const classId of ["hive", "ecumenopolis", "garden"]) {
				expect(SPECIES_HABITABILITY.of({ species: plain, planetClass: classId, homeworld: false }), classId).toBe(1)
				expect(SPECIES_HABITABILITY.of({ species: state.species[MACHINE]!, planetClass: classId, homeworld: false }), classId).toBe(1)
			}
			expect(SPECIES_HABITABILITY.of({ species: plain, planetClass: "machine", homeworld: false })).toBe(0)
			expect(SPECIES_HABITABILITY.of({ species: state.species[MACHINE]!, planetClass: "machine", homeworld: false })).toBe(1)
		})

		it("apply their class modifiers at colony scope and leave habitability to DP1.6", () => {
			const state = fresh(0)
			const colony = capital(state, 2)
			const mods = (classId: string) => {
				state.worlds.bodies.classId[colony.body] = classId
				return COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>
			}
			const base = mods("dune")
			const delta = (classId: string, key: string) => (mods(classId)[key] ?? 0) - (base[key] ?? 0)
			expect(delta("ecumenopolis", "job-output:all")).toBeCloseTo(0.2, 9)
			expect(delta("ecumenopolis", "assembly-speed")).toBeCloseTo(0.15, 9)
			expect(delta("ecumenopolis", "pop-growth")).toBeCloseTo(0.15, 9)
			expect(delta("hive", "job-output:all")).toBeCloseTo(0.1, 9)
			expect(delta("machine", "job-output:all")).toBeCloseTo(0.1, 9)
			expect(delta("machine", "housing-use")).toBeCloseTo(-0.1, 9)
			expect(delta("garden", "job-output:all")).toBeCloseTo(0.1, 9)
			expect(delta("garden", "happiness")).toBeCloseTo(0.1, 9)
			expect(delta("garden", "pop-growth")).toBeCloseTo(0.15, 9)
			expect(delta("volcanic", "job-output:metallurgist")).toBeCloseTo(0.05, 9)
			for (const classId of ["ecumenopolis", "hive", "machine", "garden"]) expect(delta(classId, "habitability")).toBe(0)
		})
	})

	describe("district sets", () => {
		it("limits each class to its set and prices the arcology city row", () => {
			expect(WORLD_DISTRICTS.allowed({ classId: "ecumenopolis" })).toEqual(["city"])
			expect(WORLD_DISTRICTS.allowed({ classId: "hive" })).toEqual(["city"])
			expect(WORLD_DISTRICTS.allowed({ classId: "machine" })).toEqual(["city"])
			expect(WORLD_DISTRICTS.allowed({ classId: "volcanic" })).toEqual(["city", "generator", "mining"])
			expect(WORLD_DISTRICTS.allowed({ classId: "dune" })).toEqual(["city", "generator", "mining", "farming"])
			expect(WORLD_DISTRICTS.cityRow({ classId: "ecumenopolis" })).toBe("arcology-housing")
			expect(WORLD_DISTRICTS.cityRow({ classId: "tomb" })).toBe("city")
			const row = TABLES.economy().districts.find((entry) => entry.id === "arcology-housing")!
			expect(row).toMatchObject({ cost: { alloys: 500 }, buildDays: 600, housing: 1500, upkeep: { energy: 5 } })
			expect(row.techHousing).toEqual([
				{ tech: "housing-1", housing: 300 },
				{ tech: "housing-2", housing: 300 },
			])
		})

		it("gives an ecumenopolis 1500 housing and an alloy cost per city district and refuses rural districts", () => {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "dune", perks: [] })
			state.techs[2] = state.techs[2]!.filter((tech) => tech !== "housing-1" && tech !== "housing-2")
			colony.districts = { city: 3, generator: 0, mining: 0, farming: 0 }
			const standard = COLONY.housing({ state, colony: colony.id })
			WORLDS.changeClass({ state, body: colony.body, to: "ecumenopolis", clearBlockers: false, rerollDeposits: false })
			expect(COLONY.housing({ state, colony: colony.id }) - standard).toBe(3 * (1500 - 1000))
			state.worlds.deposits.districtSlots[colony.body] = 9
			const city = { kind: "queue-district", empire: 2, colony: colony.id, district: "city" } as const
			expect(QUEUE.quote({ state, command: city })).toEqual({ alloys: 500 * (1 + (COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>)["district-cost"]!) || 500 })
			for (const district of ["generator", "mining", "farming"] as const) {
				expect(COLONY.districtLimit({ state, colony: colony.id, district })).toBe(0)
				expect(QUEUE.validate({ state, command: { ...city, district } })).toEqual({ accepted: false, reason: "district-cap" })
			}
		})

		it("keeps farming off volcanic worlds", () => {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "volcanic", perks: [] })
			state.worlds.deposits.farmingCap[colony.body] = 4
			expect(COLONY.districtLimit({ state, colony: colony.id, district: "farming" })).toBe(0)
		})
	})

	describe("conversion links", () => {
		it("extracts the special links with the file's costs, days and requirements", () => {
			const special = TABLES.terraform().terraformLinks.filter((link) => link.special)
			expect(special).toHaveLength(114)
			for (const link of special) expect(link.cost.energy ?? 0, link.id).toBeGreaterThan(0)
			for (const classId of HABITABLE) {
				expect(LINKS.get(`tomb>${classId}`)).toMatchObject({ cost: { energy: 10000 }, days: 7200, prerequisites: ["climate-restoration"], rerollDeposits: false })
				expect(LINKS.get(`${classId}>garden`)).toMatchObject({ cost: { energy: 7500 }, days: 3600, potential: { op: "has-ascension-perk", value: "world-shaper" } })
				expect(LINKS.get(`${classId}>hive`)).toMatchObject({ cost: { energy: 10000 }, days: 7200, potential: { op: "has-ascension-perk", value: "hive-worlds" } })
				expect(LINKS.get(`${classId}>machine`)).toMatchObject({ cost: { energy: 10000 }, days: 7200, potential: { op: "has-ascension-perk", value: "machine-worlds" } })
				expect(LINKS.get(`hive>${classId}`)).toMatchObject({ clearBlockers: true, rerollDeposits: true })
				expect(LINKS.get(`machine>${classId}`)).toMatchObject({ clearBlockers: true, rerollDeposits: true })
			}
			expect(LINKS.get("tomb>garden")).toMatchObject({ cost: { energy: 12500 }, days: 9000 })
			expect(LINKS.get("hive>machine")).toMatchObject({ cost: { energy: 10000 }, days: 7200 })
			expect(LINKS.get("machine>hive")).toMatchObject({ cost: { energy: 10000 }, days: 7200 })
		})

		it("keeps links from worlds without a colony and into volcanic worlds behind their flag, and leaves out the unreachable ones", () => {
			expect(LINKS.get("dune>volcanic")!.potential).toEqual({ op: "has-flag", value: "allow_terraforming_into_volcanic" })
			expect(LINKS.get("barren>dune")).toMatchObject({ cost: { energy: 5000 }, days: 3600, prerequisites: ["climate-restoration"], potential: { op: "has-feature", value: "terraforming-candidate" } })
			expect(LINKS.get("gray-goo>dune")).toMatchObject({ cost: { energy: 1000 }, days: 360 })
			expect(LINKS.get("barren-cold>garden")!.potential).toMatchObject({ op: "and" })
			expect(LINKS.has("dune>tomb")).toBe(false)
			expect([...LINKS.values()].some((link) => link.from === "frozen")).toBe(false)
			const toxic = [...LINKS.values()].filter((link) => link.from === "toxic")
			expect(toxic).toHaveLength(11)
			for (const link of toxic) {
				expect(link, link.id).toMatchObject({ cost: { energy: 10000 }, days: link.to === "volcanic" ? 3600 : 7200, prerequisites: ["climate-restoration"] })
				expect(link.potential, link.id).toMatchObject({ op: "and" })
				expect((link.potential as { args: unknown[] }).args, link.id).toEqual(
					expect.arrayContaining([
						{ op: "has-feature", value: "toxic-terraforming-candidate" },
						{ op: "has-ascension-perk", value: "detox" },
					]),
				)
			}
			expect([...LINKS.values()].filter((link) => Object.keys(link.cost).some((resource) => resource !== "energy")).map((link) => link.id)).toEqual(["garden>volcanic"])
		})

		it("rejects a conversion without its perk, tech or funds and accepts it with all three", () => {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "dune", perks: [] })
			const command = { kind: "terraform", empire: 2, body: colony.body, toClass: "hive" } as const
			expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "not-available" })
			state.traditions[2]!.perks = ["hive-worlds"]
			expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
			state.stockpiles[2]!.resources.energy = 9999
			expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "unaffordable" })
			stockUp(state, 2)
			const tombed = arrange({ state, empire: 2, classId: "tomb", perks: ["world-shaper"] })
			state.techs[2] = state.techs[2]!.filter((tech) => tech !== "climate-restoration")
			const toDune = { kind: "terraform", empire: 2, body: tombed.body, toClass: "dune" } as const
			expect(COMMANDS.validate({ state, command: toDune })).toEqual({ accepted: false, reason: "missing-tech" })
			expect(COMMANDS.validate({ state, command: { ...toDune, toClass: "garden" } })).toEqual({ accepted: false, reason: "missing-tech" })
		})

		it("charges the energy, runs the days, then changes the class and drops districts the set forbids", () => {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "dune", perks: ["hive-worlds"] })
			colony.districts = { city: 2, generator: 2, mining: 1, farming: 1 }
			const command = { kind: "terraform", empire: 2, body: colony.body, toClass: "hive" } as const
			const before = state.stockpiles[2]!.resources.energy
			COMMANDS.apply({ state, command })
			expect(before - state.stockpiles[2]!.resources.energy).toBe(10000)
			expect(state.terraform.projects[0]).toMatchObject({ link: "dune>hive", remaining: 7200 })
			runDays(state, 7199)
			expect(state.worlds.bodies.classId[colony.body]).toBe("dune")
			runDays(state, 1)
			expect(state.worlds.bodies.classId[colony.body]).toBe("hive")
			expect(colony.districts).toEqual({ city: 2, generator: 0, mining: 0, farming: 0 })
		})

		it("makes a machine world for 10000 energy in 7200 days and a gaia world for 7500 in 3600, each 25 % cheaper with world shaper", () => {
			const state = fresh(1)
			const colony = arrange({ state, empire: MACHINE, classId: "dune", perks: ["machine-worlds", "world-shaper"] })
			const machine = { kind: "terraform", empire: MACHINE, body: colony.body, toClass: "machine" } as const
			const gaia = { ...machine, toClass: "garden" } as const
			let before = state.stockpiles[MACHINE]!.resources.energy
			COMMANDS.apply({ state, command: gaia })
			expect(before - state.stockpiles[MACHINE]!.resources.energy).toBe(7500 * 0.75)
			expect(state.terraform.projects[0]!.remaining).toBe(3600)
			runDays(state, 3600)
			expect(state.worlds.bodies.classId[colony.body]).toBe("garden")
			before = state.stockpiles[MACHINE]!.resources.energy
			COMMANDS.apply({ state, command: machine })
			expect(before - state.stockpiles[MACHINE]!.resources.energy).toBe(10000 * 0.75)
			runDays(state, 7199)
			expect(state.worlds.bodies.classId[colony.body]).toBe("garden")
			runDays(state, 1)
			expect(state.worlds.bodies.classId[colony.body]).toBe("machine")
		})

		it("rerolls deposits and clears blockers when leaving a hive or machine world, and keeps them otherwise", () => {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "machine", perks: [] })
			const { deposits } = state.worlds
			const blocker = TABLES.blockers().blockers[0]!.id
			deposits.deposits[colony.body] = ["sentinel-deposit"]
			deposits.blockers[colony.body] = [blocker]
			const command = { kind: "terraform", empire: 2, body: colony.body, toClass: "dune" } as const
			COMMANDS.apply({ state, command })
			runDays(state, 7200)
			expect(state.worlds.bodies.classId[colony.body]).toBe("dune")
			expect(deposits.deposits[colony.body]).not.toContain("sentinel-deposit")
			expect(deposits.blockers[colony.body]).toEqual([])
			expect(deposits.districtSlots[colony.body]).toBeGreaterThan(0)

			const other = arrange({ state, empire: 2, classId: "tomb", perks: [] })
			deposits.deposits[other.body] = ["sentinel-deposit"]
			deposits.blockers[other.body] = [blocker]
			WORLDS.changeClass({ state, body: other.body, to: "dune", clearBlockers: false, rerollDeposits: false })
			expect(deposits.deposits[other.body]).toEqual(["sentinel-deposit"])
			expect(deposits.blockers[other.body]).toEqual([blocker])
		})
	})

	describe("arcology project", () => {
		function ready(): { state: GameState; colony: Colony } {
			const state = fresh(0)
			const colony = arrange({ state, empire: 2, classId: "dune", perks: ["arcology-project"] })
			colony.districts = { city: 3, generator: 0, mining: 0, farming: 0 }
			state.worlds.deposits.districtSlots[colony.body] = 3
			state.worlds.deposits.blockers[colony.body] = []
			colony.queue = []
			SECTOR_RECORDS.sync({ state })
			return { state, colony }
		}

		const command = (colony: Colony) => ({ kind: "enact-decision", empire: 2, colony: colony.id, decision: "arcology-project" }) as const

		it("extracts the decision with its cost and 3600 enactment days", () => {
			const row = TABLES.decisions().decisions.find((entry) => entry.id === "arcology-project")!
			expect(row.cost[0]!.resources).toEqual({ influence: 200, alloys: 10000 })
			expect(row.enactDays.base).toBe(3600)
			expect(row.effect).toEqual([{ op: "change-class", to: "ecumenopolis" }])
		})

		it("needs the perk, a full city set and no rural districts", () => {
			const { state, colony } = ready()
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: true })
			state.traditions[2]!.perks = []
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: false, reason: "not-available" })
			state.traditions[2]!.perks = ["arcology-project"]
			colony.districts.farming = 1
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: false, reason: "not-allowed" })
			colony.districts.farming = 0
			colony.districts.city = 2
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: false, reason: "not-allowed" })
			colony.districts.city = 3
			state.stockpiles[2]!.resources.alloys = 9999
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: false, reason: "unaffordable" })
		})

		it("charges 200 influence and 10000 alloys, converts after the enactment days and keeps pops and districts", () => {
			const { state, colony } = ready()
			const stock = state.stockpiles[2]!.resources
			const before = { influence: stock.influence, alloys: stock.alloys }
			const pops = COLONY.totalPops({ groups: colony.groups })
			COMMANDS.apply({ state, command: command(colony) })
			expect(before.influence - stock.influence).toBe(200)
			expect(before.alloys - stock.alloys).toBe(10000)
			const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
			const days = record.conversions[0]!.due - state.day
			expect([3600, 1800]).toContain(days)
			expect(COMMANDS.validate({ state, command: command(colony) })).toEqual({ accepted: false, reason: "converting" })
			state.day += days - 1
			DECISIONS.month({ state })
			expect(state.worlds.bodies.classId[colony.body]).toBe("dune")
			state.day += 1
			DECISIONS.month({ state })
			expect(state.worlds.bodies.classId[colony.body]).toBe("ecumenopolis")
			expect(record.conversions).toEqual([])
			expect(colony.districts.city).toBe(3)
			expect(COLONY.totalPops({ groups: colony.groups })).toBe(pops)
		})

		it("blocks terraforming while the conversion runs and the decision while terraforming", () => {
			const { state, colony } = ready()
			COMMANDS.apply({ state, command: command(colony) })
			const terraform = { kind: "terraform", empire: 2, body: colony.body, toClass: "glacial" } as const
			expect(COMMANDS.validate({ state, command: terraform })).toEqual({ accepted: false, reason: "terraforming" })
			const second = ready()
			COMMANDS.apply({ state: second.state, command: { ...terraform, body: second.colony.body } })
			expect(COMMANDS.validate({ state: second.state, command: command(second.colony) })).toEqual({ accepted: false, reason: "converting" })
		})

		it("is enacted by the sector AI on a capital that already has only city districts", () => {
			const { state, colony } = ready()
			const alloys = state.stockpiles[2]!.resources.alloys
			AI_SECTORS.step({ state })
			expect(SECTOR_RECORDS.ofColony({ state, colony: colony.id })!.conversions).toHaveLength(1)
			expect(alloys - state.stockpiles[2]!.resources.alloys).toBeGreaterThanOrEqual(10000)
		})
	})

	describe("world conversion AI", () => {
		it("starts a hive world on the lowest-habitability colony of a hive empire", () => {
			const state = fresh(0)
			const classId = lowestHabitable(state, HIVE)
			const colony = arrange({ state, empire: HIVE, classId, perks: ["hive-worlds"] })
			AI_WORLDS.step({ state })
			const project = state.terraform.projects.find((entry) => entry.empire === HIVE)
			expect(project).toMatchObject({ body: colony.body, link: `${classId}>hive` })
		})

		it("starts a machine world for a machine empire and a gaia world for a world-shaper empire", () => {
			const machine = fresh(1)
			const machineClass = lowestHabitable(machine, MACHINE)
			arrange({ state: machine, empire: MACHINE, classId: machineClass, perks: ["machine-worlds"] })
			AI_WORLDS.step({ state: machine })
			expect(machine.terraform.projects.find((entry) => entry.empire === MACHINE)!.link).toBe(`${machineClass}>machine`)

			const gaia = fresh(0)
			const gaiaClass = lowestHabitable(gaia, 2)
			arrange({ state: gaia, empire: 2, classId: gaiaClass, perks: ["world-shaper"] })
			AI_WORLDS.step({ state: gaia })
			expect(gaia.terraform.projects.find((entry) => entry.empire === 2)!.link).toBe(`${gaiaClass}>garden`)
		})

		it("waits for the terraforming budget, skips empires without the perk and leaves special links out of regular terraforming", () => {
			const poor = fresh(0)
			arrange({ state: poor, empire: HIVE, classId: lowestHabitable(poor, HIVE), perks: ["hive-worlds"] })
			poor.stockpiles[HIVE]!.budgetStarted = true
			poor.stockpiles[HIVE]!.budget.energy_expenditure_terraforming = 9999
			AI_WORLDS.step({ state: poor })
			expect(poor.terraform.projects.filter((entry) => entry.empire === HIVE)).toHaveLength(0)

			const none = fresh(0)
			arrange({ state: none, empire: HIVE, classId: lowestHabitable(none, HIVE), perks: [] })
			AI_WORLDS.step({ state: none })
			expect(none.terraform.projects.filter((entry) => entry.empire === HIVE)).toHaveLength(0)

			const regular = fresh(0)
			arrange({ state: regular, empire: HIVE, classId: lowestHabitable(regular, HIVE), perks: ["hive-worlds", "world-shaper"] })
			AI_TERRAFORM.step({ state: regular })
			for (const project of regular.terraform.projects) expect(LINKS.get(project.link)!.special).toBe(false)
		})
	})
})
