import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_RIGHTS } from "@/model/starreach/ai/rights"
import { COLONY } from "@/model/starreach/colonies"
import { GROWTH } from "@/model/starreach/colonies/growth"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { AI_COUNCIL } from "@/model/starreach/ai/council"
import { LEADERS } from "@/model/starreach/leaders"
import { COUNCIL_NODES } from "@/model/starreach/politics/council/nodes"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { ECONOMY } from "@/model/starreach/economy"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import { PANELS } from "@/model/starreach/panels"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { GESTALT_ASSEMBLY } from "@/model/starreach/empire-types/gestalt/assembly"
import { GESTALT_RIGHTS } from "@/model/starreach/empire-types/gestalt/rights"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SUCCESSION } from "@/model/starreach/leaders/succession"
import { COUNCIL } from "@/model/starreach/politics/council"
import { POPS } from "@/model/starreach/pops"
import { ROBOTS } from "@/model/starreach/pops/robots"
import { STABILITY } from "@/model/starreach/stability"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { resetRegistry } from "./economy-fixture"
import { quietGame } from "./fleets-fixture"
import { FORCED, HIVE, MACHINE, PURIFIER } from "./gestalt-fixture"
import { copyOf } from "./species-fixture"

const C = GESTALT.CONSTANTS
const ECONOMY_TABLE = TABLES.economy()
const POPS_PER_JOB = ECONOMY_TABLE.constants[0].popsPerJob
const WARM_UP_YEARS = 5
const GUESTS = 800
let base: ArrayBuffer

function warmUp(): ArrayBuffer {
	REGISTRY.installAll()
	const state = STARREACH_GENERATION.create({ seed: "m9-gestalt", shape: "spiral_2", forced: FORCED })
	TICK.advance({ state, days: WARM_UP_YEARS * 360 })
	return STATE.serialize(state)
}

function capital(state: GameState, empire: number): Colony {
	return state.colonies.find((colony) => colony.empire === empire && state.worlds.bodies.homeEmpire[colony.body] === empire)!
}

function job(id: string) {
	return ECONOMY_TABLE.jobs.find((row) => row.id === id)!
}

function addGuests(state: GameState, empire: number): number {
	const guest = { ...state.species[PURIFIER]!, name: "Guests", parents: [] as number[] }
	state.species.push(guest)
	const species = state.species.length - 1
	POPS.addGroup({ state, colony: capital(state, empire).id, speciesId: species, ethic: "", count: GUESTS })
	return species
}

function groupOf(colony: Colony, species: number) {
	return colony.groups.filter((group) => group.speciesId === species)
}

function pops(colony: Colony, species: number): number {
	return groupOf(colony, species).reduce((sum, group) => sum + group.count, 0)
}

function settleColony(state: GameState, colony: Colony, count: number): void {
	colony.groups = [{ speciesId: colony.empire, stratum: "full", ethic: "", count }]
	colony.report.unemployed = [0]
	colony.report.filled.roboticist = 0
	state.stockpiles[colony.empire]!.deficits.food = false
}

describe("starreach gestalt and machine empires", () => {
	beforeAll(() => {
		base = warmUp()
	}, 240000)
	afterAll(resetRegistry)

	it("names jobs after the drones of the files", () => {
		const state = STATE.deserialize(base.slice(0))
		const title = (empire: number, id: string) => JOB_VARIANTS.names({ state, colony: capital(state, empire) }).get(id)
		for (const empire of [HIVE, MACHINE]) state.governments[empire]!.civics = []
		expect(["politician", "bureaucrat", "researcher:physics", "metallurgist", "trader"].map((id) => title(HIVE, id))).toEqual(["synapse-drone", "synapse-drone", "brain-drone-physicist", "alloy-drone", "logistics-drone"])
		expect(["politician", "bureaucrat", "researcher:physics", "metallurgist", "trader"].map((id) => title(MACHINE, id))).toEqual(["coordinator", "coordinator", "calculator-physicist", "fabricator", "logistics-drone"])
		state.governments[HIVE]!.civics = ["hive-catalytic-processing"]
		expect(title(HIVE, "metallurgist")).toBe("catalytic-drone")
		const jobs = PANELS.of({ state, empire: MACHINE, panel: "colony", subject: capital(state, MACHINE).id }).sections.find((section) => section.heading === "Jobs")!
		const names = jobs.rows.map((row) => JSON.stringify(row).toLowerCase())
		expect(names.filter((row) => row.includes("coordinator"))).toHaveLength(1)
		expect(names.some((row) => row.includes("politician") || row.includes("bureaucrat"))).toBe(false)
	})

	it("forces a hive mind, a machine intelligence and a purifier through the setup", () => {
		const state = copyOf(base)
		expect(state.empireTypes.slice(0, 3).map((entry) => entry.kind)).toEqual(["hive", "machine", "regular"])
		expect(state.governments[PURIFIER]!.civics).toEqual(["fanatic-purifiers"])
		expect(state.species[MACHINE]!.archetype).toBe("machine")
	})

	it("fills drone rows with the archetype's upkeep and no consumer goods", () => {
		const physics = job("researcher:physics")
		const hive = GESTALT.jobTerms({ kind: "hive", row: physics })
		const machine = GESTALT.jobTerms({ kind: "machine", row: physics })
		expect(hive.produces.physics).toBe(3)
		expect(hive.upkeep).toEqual({ minerals: 4 })
		expect(machine.upkeep).toEqual({ energy: 3 })
		expect(GESTALT.jobTerms({ kind: "machine", row: job("miner") })).toMatchObject({ produces: { minerals: 4 }, upkeep: {} })
		expect(GESTALT.jobTerms({ kind: "hive", row: job("artisan") }).upkeep).toEqual({ minerals: 10 })
		expect(GESTALT.jobTerms({ kind: "regular", row: physics })).toBe(physics)
		expect(GESTALT.jobTerms({ kind: "hive", row: job("healthcare") }).upkeep["consumer-goods"]).toBeUndefined()
		expect(GESTALT.jobAmenities({ kind: "hive", row: job("entertainer") })).toBe(400)
		expect(GESTALT.jobAmenities({ kind: "regular", row: job("entertainer") })).toBe(job("entertainer").amenities)
		const archetypeUpkeep = ECONOMY_TABLE.constants[0].popUpkeep
		expect(archetypeUpkeep.find((row) => row.archetype === "machine")?.resource).toBe("energy")
		expect(archetypeUpkeep.find((row) => row.archetype === "biological")?.resource).toBe("food")
	})

	it("charges gestalt pops no consumer goods", () => {
		const state = copyOf(base)
		const net = (kind: "hive" | "regular"): number => {
			state.empireTypes[HIVE]!.kind = kind
			ECONOMY.month({ state })
			return state.stockpiles[HIVE]!.net["consumer-goods"]
		}
		const asRegular = net("regular")
		const asHive = net("hive")
		expect(asHive).toBeGreaterThan(asRegular)
	})

	it("assembles monthly points until overcrowding stops assembly, and machine pops do not grow", () => {
		const state = copyOf(base)
		const colony = capital(state, MACHINE)
		settleColony(state, colony, 3000)
		const housing = COLONY.housing({ state, colony: colony.id })
		const points = GESTALT_ASSEMBLY.points({ state, colony })
		expect(points).toBeGreaterThanOrEqual(C.authorityPoints)
		GESTALT_ASSEMBLY.month({ state })
		expect(pops(colony, MACHINE)).toBeCloseTo(3000 + points, 6)
		colony.report.filled.roboticist = 2 * POPS_PER_JOB
		expect(GESTALT_ASSEMBLY.points({ state, colony })).toBeCloseTo(points + 2 * C.replicatorPoints * (points / C.authorityPoints), 6)
		colony.groups = [{ speciesId: MACHINE, stratum: "full", ethic: "", count: housing }]
		GESTALT_ASSEMBLY.month({ state })
		expect(pops(colony, MACHINE)).toBeGreaterThan(housing)
		colony.groups[0]!.count = housing * 2
		GESTALT_ASSEMBLY.month({ state })
		expect(pops(colony, MACHINE)).toBe(housing * 2)
		settleColony(state, colony, 3000)
		GROWTH.month({ state })
		expect(pops(colony, MACHINE)).toBe(3000)
		const hive = capital(state, HIVE)
		settleColony(state, hive, 3000)
		GROWTH.month({ state })
		expect(pops(hive, HIVE)).toBeGreaterThan(3000)
	})

	it("scores stability from amenities and housing with no happiness term", () => {
		const state = copyOf(base)
		const colony = capital(state, MACHINE)
		settleColony(state, colony, 3000)
		const deficits = state.stockpiles[MACHINE]!.deficits
		deficits["consumer-goods"] = false
		deficits.unity = false
		STABILITY.month({ state })
		const clean = colony.stability.value
		deficits["consumer-goods"] = true
		deficits.food = true
		STABILITY.month({ state })
		expect(colony.stability.value).toBe(clean)
		const { ratio } = colony.stability
		const mods = COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>
		const term = ratio < 1 ? (C.amenitiesLow * (1 - ratio)) / 0.75 : (C.amenitiesHigh * (ratio - 1)) / 1
		expect(colony.stability.value).toBeCloseTo(Math.min(100, Math.max(0, 50 + term + (mods.stability ?? 0))), 6)
		expect(C).toMatchObject({ amenitiesLow: -50, amenitiesHigh: 20, housingLow: -20, outputLow: -0.5, outputHigh: 0.3 })
		const regular = capital(state, PURIFIER)
		state.stockpiles[PURIFIER]!.deficits["consumer-goods"] = false
		STABILITY.month({ state })
		const before = regular.stability.value
		state.stockpiles[PURIFIER]!.deficits["consumer-goods"] = true
		STABILITY.month({ state })
		expect(regular.stability.value).toBe(before)
	})

	it("seats the gestalt councilors for gestalt empires only, and a ruler has no term and is replaced by the top official", () => {
		const state = copyOf(base)
		const seatIds = (empire: number) => COUNCIL.seats({ state, empire }).map((row) => row.id)
		expect(seatIds(HIVE)).toContain("gestalt-growth")
		expect(seatIds(MACHINE)).toContain("gestalt-cognitive")
		expect(seatIds(PURIFIER)).not.toContain("gestalt-growth")
		for (const empire of [HIVE, MACHINE]) {
			const { authority } = state.governments[empire]!
			expect(SUCCESSION.kind({ authority })).toBe("life")
			const officials = state.leaders[empire]!.roster.filter((leader) => leader.class === "official" && !leader.isRuler && !leader.isHeir && !leader.isNode)
			expect(officials.length).toBeGreaterThan(0)
			officials[0]!.level = 9
			const rng = STATE.rng({ state })
			SUCCESSION.rulerDied({ state, empire, rng })
			expect(state.governments[empire]!.rulerId).toBe(officials[0]!.id)
			expect(state.governments[empire]!.termEndsDay).toBe(-1)
		}
		expect(C.machineLeaderLifespan).toBe(20)
	})

	it("seats four node leaders in each gestalt empire and none elsewhere, with no upkeep and no recall", () => {
		const state = copyOf(base)
		const expected = { "gestalt-growth": "official", "gestalt-cognitive": "scientist", "gestalt-legion": "commander", "gestalt-regulatory": "official" }
		for (const empire of [HIVE, MACHINE]) {
			const nodes = state.leaders[empire]!.roster.filter((leader) => leader.isNode)
			expect(nodes).toHaveLength(4)
			for (const node of nodes) {
				expect(node.class).toBe(expected[node.council as keyof typeof expected])
				expect(node.traits[0]).toMatch(/^subclass-.*-councilor$/)
				expect(node.traits.length).toBeGreaterThanOrEqual(2)
				expect(COUNCIL.holder({ state, empire, position: node.council })).toBe(node)
				expect(COMMANDS.apply({ state, command: { kind: "release-councilor", empire, leader: node.id } })).toEqual({ accepted: false, reason: "ruler-locked" })
				expect(COMMANDS.apply({ state, command: { kind: "dismiss-leader", empire, leader: node.id } })).toEqual({ accepted: false, reason: "ruler-locked" })
			}
			const paid = state.leaders[empire]!.roster.filter((leader) => !leader.isHeir && leader.council === "")
			const level = paid.reduce((sum, leader) => sum + leader.level, 0)
			LEADERS.refreshUpkeep({ state, empire })
			expect(state.stockpiles[empire]!.leaderUpkeep.unity).toBeGreaterThan(0)
			for (const node of nodes) node.level = 10
			LEADERS.refreshUpkeep({ state, empire })
			const nodeFree = state.stockpiles[empire]!.leaderUpkeep.unity
			for (const node of nodes) node.level = 1
			LEADERS.refreshUpkeep({ state, empire })
			expect(state.stockpiles[empire]!.leaderUpkeep.unity).toBe(nodeFree)
			expect(level).toBeGreaterThan(0)
		}
		expect(state.leaders[PURIFIER]!.roster.some((leader) => leader.isNode)).toBe(false)
		const growth = state.leaders[HIVE]!.roster.find((leader) => leader.isNode && leader.council === "gestalt-growth")!
		const other = state.leaders[HIVE]!.roster.find((leader) => leader.class === "official" && !leader.isNode && !leader.isRuler && !leader.isHeir)!
		expect(COMMANDS.apply({ state, command: { kind: "assign-councilor", empire: HIVE, leader: other.id, position: "gestalt-growth" } })).toEqual({ accepted: false, reason: "seat-taken" })
		expect(COMMANDS.apply({ state, command: { kind: "assign-leader", empire: HIVE, leader: growth.id, target: { kind: "none" } } })).toEqual({ accepted: false, reason: "ruler-locked" })
	})

	it("seats the growth node outside the council cap and counts the other three nodes in it", () => {
		const state = copyOf(base)
		const ids = COUNCIL.seats({ state, empire: HIVE }).map((row) => row.id)
		expect(ids.slice(0, 1)).toEqual(["gestalt-growth"])
		expect(ids).toEqual(expect.arrayContaining(["gestalt-cognitive", "gestalt-legion", "gestalt-regulatory"]))
		expect(ids.length).toBeLessThanOrEqual(1 + TABLES.council().constants[0].councilSeats)
	})

	it("maps the node legion seat to influence and node experience gains to the leader grant", () => {
		const state = copyOf(base)
		const legion = state.leaders[HIVE]!.roster.find((leader) => leader.council === "gestalt-legion")!
		const influence = () => MODIFIERS.of({ state, scope: { kind: "empire", empire: HIVE } })["influence-income"] ?? 0
		legion.level = 1
		const low = influence()
		legion.level = 5
		expect(influence() - low).toBeCloseTo(0.4, 9)
		const growth = state.leaders[HIVE]!.roster.find((leader) => leader.council === "gestalt-growth")!
		const gain = () => {
			growth.xp = 0
			growth.level = 1
			LEADERS.award({ state, empire: HIVE, leader: growth, amount: 10 })
			return growth.xp
		}
		const before = gain()
		state.council[HIVE]!.active.push({ id: "agenda-gestalt-boost-growth", endsDay: state.day + 360 })
		MODIFIERS.invalidate()
		expect(gain() - before).toBeCloseTo(10 * 1.0, 6)
		state.council[HIVE]!.active = []
		state.techs[HIVE]!.push("node-culling-2")
		expect(gain() - before).toBeCloseTo(10 * 0.25, 6)
	})

	it("restores a node through the hive and machine agendas, resetting its level to the restored-node bonus", () => {
		const state = copyOf(base)
		for (const [empire, tech, agenda] of [[HIVE, "node-culling-1", "agenda-hive-restore-growth"], [MACHINE, "node-reformatting-1", "agenda-machine-restore-cognitive"]] as const) {
			const ids = () => COUNCIL.agendas({ state, empire }).map((row) => row.id)
			expect(ids()).not.toContain(agenda)
			state.techs[empire]!.push(tech)
			expect(ids()).toContain(agenda)
			expect(ids().filter((id) => id.includes(empire === HIVE ? "machine-restore" : "hive-restore"))).toEqual([])
			const position = agenda.endsWith("growth") ? "gestalt-growth" : "gestalt-cognitive"
			const seat = () => state.leaders[empire]!.roster.find((leader) => leader.council === position)!
			const old = seat()
			old.level = 7
			const rowCost = TABLES.council().agendas.find((row) => row.id === agenda)!.cost
			expect(rowCost).toBe(7000)
			expect(COMMANDS.apply({ state, command: { kind: "set-agenda", empire, agenda } })).toEqual({ accepted: true })
			state.council[empire]!.progress = rowCost
			COUNCIL.registration.monthlySteps[0]!({ state })
			const fresh = seat()
			expect(fresh.id).not.toBe(old.id)
			expect(state.leaders[empire]!.roster).not.toContain(old)
			expect(state.leaders[empire]!.roster.filter((leader) => leader.isNode)).toHaveLength(4)
			const bonus = Math.round(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["restored-node-skill"] ?? 0)
			expect(fresh.level).toBe(Math.min(7, 1 + bonus))
			expect(fresh.traits[0]).toBe(old.traits[0])
			expect(state.council[empire]!.agenda).toBe("")
			expect(state.council[empire]!.cooldowns[agenda]).toBeGreaterThan(state.day)
			expect(state.council[empire]!.active.map((entry) => entry.id)).toContain(agenda)
		}
		const tiers = state.techs[HIVE]!
		tiers.push("node-culling-2", "node-culling-3")
		expect(Math.round(MODIFIERS.of({ state, scope: { kind: "empire", empire: HIVE } })["restored-node-skill"] ?? 0)).toBeGreaterThanOrEqual(4)
	})

	it("lets the AI restore a node only when it holds a negative trait", () => {
		const state = copyOf(base)
		state.techs[HIVE]!.push("node-culling-1")
		const row = TABLES.council().agendas.find((entry) => entry.id === "agenda-hive-restore-regulatory")!
		expect(COUNCIL_NODES.worthRestoring({ state, empire: HIVE, row })).toBe(false)
		const node = state.leaders[HIVE]!.roster.find((leader) => leader.council === "gestalt-regulatory")!
		node.traits.push(TABLES.leaderTraits().traits.find((trait) => trait.tier === "negative")!.id)
		expect(COUNCIL_NODES.worthRestoring({ state, empire: HIVE, row })).toBe(true)
		state.council[HIVE]!.agenda = ""
		for (let attempt = 0; attempt < 5; attempt++) {
			state.council[HIVE]!.agenda = ""
			AI_COUNCIL.step({ state })
			expect(state.council[HIVE]!.agenda).not.toMatch(/restore-(growth|cognitive|legion)$/)
		}
	})

	it("floors machine habitability at 0.5 on every habitable class but volcanic, which rates 0.25", () => {
		const state = copyOf(base)
		const table = SPECIES_HABITABILITY.table({ species: state.species[MACHINE]! })
		for (const [id, value] of Object.entries(table)) expect(value).toBeGreaterThanOrEqual(id === "volcanic" ? C.machineHabitabilityFloor / 2 : C.machineHabitabilityFloor)
		const organic = SPECIES_HABITABILITY.table({ species: state.species[HIVE]! })
		expect(Math.min(...Object.values(organic))).toBeLessThan(C.machineHabitabilityFloor)
	})

	it("gives a rogue servitor's organic pops trophy jobs worth one unity per job", () => {
		const state = copyOf(base)
		const guests = addGuests(state, MACHINE)
		state.governments[MACHINE]!.civics = ["machine-servitor"]
		GESTALT_RIGHTS.month({ state })
		const colony = capital(state, MACHINE)
		expect(POPS.rightsOf({ state, empire: MACHINE, species: guests })!.citizenship).toBe("trophy")
		const group = groupOf(colony, guests)[0]!
		expect(group.stratum).toBe("trophy")
		expect(GESTALT.groupOutput({ state, colony, group })).toEqual({ resource: "unity", amount: (GUESTS / POPS_PER_JOB) * C.bioTrophyUnity })
		const { unemployed } = ECONOMY.fill({ colony, capacity: COLONY.capacity({ state, colony: colony.id }) })
		expect(unemployed[colony.groups.indexOf(group)]).toBe(0)
		expect(aiRightsMoved(state, MACHINE)).toBe(false)
	})

	it("converts an assimilator's organic pops five at a time, up to 5d20 pops a colony a month, with no tech and no alloys", () => {
		const state = copyOf(base)
		const guests = addGuests(state, MACHINE)
		state.governments[MACHINE]!.civics = ["machine-assimilator"]
		const alloys = state.stockpiles[MACHINE]!.resources.alloys
		GESTALT_RIGHTS.month({ state })
		expect(state.stockpiles[MACHINE]!.resources.alloys).toBe(alloys)
		const colony = capital(state, MACHINE)
		expect(groupOf(colony, guests)[0]!.stratum).toBe("assimilation")
		ROBOTS.registration.monthlySteps[0]!({ state })
		const child = state.species.findIndex((entry) => entry.form === "cyborg" && entry.parents[0] === guests)
		expect(child).toBeGreaterThan(0)
		const moved = pops(colony, child)
		expect(moved).toBeGreaterThanOrEqual(5)
		expect(moved).toBeLessThanOrEqual(100)
		expect(moved % 5).toBe(0)
		expect(pops(colony, guests)).toBeCloseTo(GUESTS - moved, 6)
		for (let month = 0; month < 12 * 10 && pops(colony, guests) >= 1; month++) ROBOTS.registration.monthlySteps[0]!({ state })
		expect(pops(colony, guests)).toBeLessThan(1)
		expect(pops(colony, child)).toBeCloseTo(GUESTS, 3)
		expect(groupOf(colony, child)[0]!.stratum).toBe("full")
		expect(state.species[child]!.form).toBe("cyborg")
	})

	it("purges for an exterminator without refugees and for a devouring swarm into society research with refugees", () => {
		const state = copyOf(base)
		const guests = addGuests(state, MACHINE)
		const swarmGuests = addGuests(state, HIVE)
		state.governments[MACHINE]!.civics = ["machine-terminator"]
		state.governments[HIVE]!.civics = ["hive-devouring-swarm"]
		GESTALT_RIGHTS.month({ state })
		const exterminated = POPS.rightsOf({ state, empire: MACHINE, species: guests })!
		const processed = POPS.rightsOf({ state, empire: HIVE, species: swarmGuests })!
		expect([exterminated.citizenship, exterminated.purge]).toEqual(["undesirable", "normal"])
		expect([processed.citizenship, processed.purge]).toEqual(["undesirable", "processing"])
		const refugees = state.refugees.pending.length
		POPS.month({ state })
		const rate = (id: string) => TABLES.rights().purges.find((row) => row.id === id)!.declineRate
		expect(pops(capital(state, MACHINE), guests)).toBeCloseTo(Math.max(0, GUESTS - rate("normal")), 6)
		expect(pops(capital(state, HIVE), swarmGuests)).toBeCloseTo(GUESTS - rate("processing"), 6)
		const pending = state.refugees.pending.slice(refugees)
		expect(pending.some((entry) => entry.empire === MACHINE)).toBe(false)
		expect(pending.some((entry) => entry.empire === HIVE)).toBe(true)
		const hive = capital(state, HIVE)
		const group = groupOf(hive, swarmGuests)[0]!
		expect(GESTALT.groupOutput({ state, colony: hive, group })).toEqual({ resource: "society", amount: (group.count / POPS_PER_JOB) * C.processingResearchPerJob })
	})

	it("keeps robots in a machine empire as its own full citizens", () => {
		const state = copyOf(base)
		expect(ROBOTS.governed({ state, empire: MACHINE })).toBe(false)
		const robots = { ...state.species[MACHINE]!, archetype: "robot" as const, name: "Servitors" }
		state.species.push(robots)
		const rights = POPS.ensureRights({ state, empire: MACHINE, species: state.species.length - 1 })
		expect(rights.citizenship).toBe("full")
		expect(GESTALT.assembles({ state, empire: MACHINE, species: state.species.length - 1 })).toBe(true)
		expect(GESTALT.assembles({ state, empire: HIVE, species: HIVE })).toBe(false)
	})

	it("hands every empire the genocidal threat record for a total-war empire and shuts it out of pacts", () => {
		const state = copyOf(base)
		RELATIONS.meet({ state, a: PURIFIER, b: HIVE })
		OPINION.month({ state })
		expect(RELATIONS.genocidal({ state, empire: PURIFIER })).toBe(true)
		const threat = (holder: number, target: number) => OPINION.records({ state, holder, target }).find((entry) => entry.modifier === "genocidal-threat")
		expect(threat(HIVE, PURIFIER)?.value).toBe(-1000)
		expect(threat(PURIFIER, HIVE)).toBeUndefined()
		state.governments[HIVE]!.civics = ["hive-devouring-swarm"]
		OPINION.month({ state })
		expect(threat(HIVE, PURIFIER)).toBeUndefined()
		expect(COMMANDS.apply({ state, command: { kind: "propose-pact", empire: HIVE, target: PURIFIER, pact: "nap" } })).toMatchObject({ accepted: false })
	})

	it("declares a total war without a claim and refuses surrender, then transfers every occupied system at peace", () => {
		const state = quietGame({ seed: "m9-total", sources: [] })
		state.governments[0]!.civics = ["fanatic-purifiers"]
		RELATIONS.meet({ state, a: 0, b: 1 })
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: 1, goal: "conquest" })).toBe("potential")
		expect(CASUS_BELLI.validate({ state, attacker: 1, defender: 0, goal: "cleansing" })).toBe("no-casus-belli")
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: 1, goal: "cleansing" })).toBeNull()
		expect(CASUS_BELLI.totalWarGoal({ state, empire: 0 })).toBe("cleansing")
		expect(COMMANDS.apply({ state, command: { kind: "declare-war", empire: 0, target: 1, goal: "cleansing" } })).toEqual({ accepted: true })
		const war = state.wars.active[0]!
		expect(war).toMatchObject({ attackerGoal: "cleansing", defenderGoal: "end-threat", casusBelli: "purification" })
		for (const terms of ["surrender", "demand"] as const) {
			expect(COMMANDS.apply({ state, command: { kind: "offer-peace", empire: 1, target: 0, terms } })).toEqual({ accepted: false, reason: "forbidden-offer" })
			expect(COMMANDS.apply({ state, command: { kind: "offer-peace", empire: 0, target: 1, terms } })).toEqual({ accepted: false, reason: "forbidden-offer" })
		}
		const home = state.colonies.find((colony) => colony.empire === 1)!
		const spare = state.galaxy.systemOwner.findIndex((owner) => owner === -1)
		state.galaxy.systemOwner[spare] = 1
		state.territory.outposts.push({ empire: 1, system: spare, hp: 0, armor: OUTPOSTS.outpostArmor(), weapons: [] })
		state.stockpiles[1]!.outposts += 1
		home.occupier = 0
		OCCUPATION.set({ state, system: home.system, occupier: 0 })
		OCCUPATION.set({ state, system: spare, occupier: 0 })
		WAR_RECORDS.participant({ war, empire: 1 })!.highMonths = TABLES.war().constants[0].enforceStatusQuoMonths
		WAR_PEACE.forced({ state })
		expect(state.wars.active).toHaveLength(0)
		expect(state.wars.records[0]).toMatchObject({ outcome: "status-quo", how: "forced", systemsTransferred: 2, coloniesTransferred: 1 })
		expect(state.galaxy.systemOwner[home.system]).toBe(0)
		expect(state.galaxy.systemOwner[spare]).toBe(0)
		expect(WAR_RECORDS.truceBetween({ state, a: 0, b: 1 })).toBe(true)
	})

	it("picks the total-war goal from the held civic", () => {
		const state = quietGame({ seed: "m9-ai", sources: [] })
		state.governments[0]!.civics = ["fanatic-purifiers"]
		state.governments[1]!.civics = []
		expect(CASUS_BELLI.totalWarGoal({ state, empire: 0 })).toBe("cleansing")
		expect(CASUS_BELLI.totalWarGoal({ state, empire: 1 })).toBeUndefined()
		state.governments[0]!.civics = ["machine-assimilator"]
		expect(CASUS_BELLI.totalWarGoal({ state, empire: 0 })).toBe("assimilation")
		state.governments[0]!.civics = ["hive-devouring-swarm"]
		expect(CASUS_BELLI.totalWarGoal({ state, empire: 0 })).toBe("absorption")
	})
})

function aiRightsMoved(state: GameState, empire: number): boolean {
	const wanted = state.rights.filter((rights) => rights.empire === empire)
	const before = wanted.map((rights) => rights.citizenship)
	AI_RIGHTS.step({ state })
	return wanted.some((rights, index) => rights.citizenship !== before[index])
}
