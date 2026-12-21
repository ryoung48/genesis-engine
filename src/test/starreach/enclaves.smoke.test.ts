import { beforeAll, describe, expect, it } from "vitest"
import { ENCLAVES } from "@/model/starreach/actors/enclaves"
import { ENCLAVE_FOUNDING } from "@/model/starreach/actors/enclaves/founding"
import { MERCENARIES } from "@/model/starreach/actors/enclaves/mercenaries"
import { ACTOR_LANES } from "@/model/starreach/actors/lanes"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_ENCLAVES } from "@/model/starreach/ai/enclaves"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { COMMAND_LIMIT } from "@/model/starreach/fleets/command-limit"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { BODIES } from "@/model/starreach/generation/bodies"
import { GRAPH } from "@/model/shared/graph"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { EnclaveType } from "@/model/starreach/tables/types"
import { installQuiet, spawnShips } from "@/test/starreach/fleets-fixture"

const TABLE = TABLES.enclaves()
const C = TABLE.constants[0]
const F = TABLE.founding
const NO_ENCLAVE = -1
const A = 0
let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function enclaveOf(state: GameState, type: EnclaveType): number {
	return ACTOR_ROSTER.ofKind({ state, kind: "enclave" }).find((record) => record.type === type)!.empire
}

function meet(state: GameState, enclave: number): void {
	RELATIONS.meet({ state, a: A, b: enclave })
}

function deal(state: GameState, enclave: number, body: { kind: "offer"; offer: string } | { kind: "hire"; fleet: number } | { kind: "extend"; contract: number }) {
	return COMMANDS.apply({ state, command: { kind: "enclave-deal", empire: A, enclave, deal: body } })
}

function enrich(state: GameState, amount: number): void {
	state.stockpiles[A]!.resources.energy = amount
}

function ownedSite(state: GameState, empire: number): number {
	const { bodies } = state.worlds
	const asteroids = new Set(TABLES.planetClasses().classes.filter((row) => row.isAsteroid).map((row) => row.id))
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.galaxy.systemOwner[system] !== empire) continue
		if (BODIES.ofSystem({ state, system }).some((body) => bodies.parent[body]! >= 0 || asteroids.has(bodies.classId[body]!))) return system
	}
	return -1
}

function founderOf(state: GameState): number {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.governments[empire]!.ethics.includes("collective") && ownedSite(state, empire) >= 0) return empire
	throw new Error("no empire owns a system with a moon or an asteroid")
}

function prepare(state: GameState, empire: number): number {
	const system = ownedSite(state, empire)
	const each = state.designs[empire]!.designs[SHIPS.currentDesign({ state, empire, kind: "corvette" })]!.stats.navalSize
	const fleet = spawnShips({ state, empire, system, kind: "corvette", count: Math.ceil(F.fleetSize / each) })
	expect(COMMAND_LIMIT.used({ state, empire, ships: fleet.ships })).toBeGreaterThanOrEqual(F.fleetSize)
	const commander = state.leaders[empire]!.roster.find((leader) => leader.class === "commander")!
	commander.assignment = { kind: "fleet", id: fleet.id }
	Object.assign(state.stockpiles[empire]!.resources, { energy: 1e6, alloys: 1e6, influence: 1e3 })
	return fleet.id
}

function found(state: GameState, empire: number, fleet: number) {
	return COMMANDS.apply({ state, command: { kind: "enclave-deal", empire, enclave: NO_ENCLAVE, deal: { kind: "found", fleet } } })
}

function foundMercenary(state: GameState): { founder: number; enclave: number } {
	const founder = founderOf(state)
	state.governments[founder]!.civics.push("warrior-culture")
	const fleetId = prepare(state, founder)
	expect(found(state, founder, fleetId)).toEqual({ accepted: true })
	return { founder, enclave: enclaveOf(state, "mercenary") }
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: "enclaves-1", shape: "spiral_2" }))
}, 120_000)

function stationsOf(state: GameState, empire: number): number[] {
	return [...state.galaxy.systemOwner].flatMap((owner, system) => (owner === empire ? [system] : []))
}

describe("enclave placement", () => {
	it("places the Leviathans and salvager enclave systems at least minJumps from every home, with the initializers' star classes", () => {
		const state = game()
		const records = ACTOR_ROSTER.ofKind({ state, kind: "enclave" })
		expect(records.map((record) => record.type).sort()).toEqual(["artisan", "curator", "muutagan", "riggan", "salvager", "shroudwalker", "xuracorp"])
		const regular = [...Array(state.galaxy.homes.length).keys()].filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
		const { dist } = GRAPH.bfs({ graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }, sources: regular.map((empire) => state.galaxy.homes[empire]!), maxHops: Number.MAX_SAFE_INTEGER })
		const standard = new Set(TABLES.starClasses().randomizers.find((entry) => entry.id === "standard")!.stars)
		const all: number[] = []
		for (const record of records) {
			const systems = stationsOf(state, record.empire)
			const rows = TABLE.systems.filter((row) => row.country === record.type)
			expect(systems).toHaveLength(rows.length)
			expect(systems).toContain(state.galaxy.homes[record.empire])
			const stars = systems.map((system) => state.worlds.systems.starClass[system]!)
			if (record.type === "curator") {
				expect(stars).toContain("black-hole")
				expect(stars).toContain("pulsar")
				expect(stars.filter((star) => standard.has(star))).toHaveLength(1)
			} else expect(stars.every((star) => standard.has(star))).toBe(true)
			for (const system of systems) expect(dist[system]).toBeGreaterThanOrEqual(C.minJumps)
			all.push(...systems)
			expect(ACTOR_ROSTER.runsAi({ state, empire: record.empire })).toBe(false)
		}
		expect(new Set(all).size).toBe(TABLE.systems.length)
		expect(all).toHaveLength(11)
	})

	it("founds no mercenary enclave at generation", () => {
		const state = game()
		expect(ACTOR_ROSTER.ofKind({ state, kind: "enclave" }).some((record) => record.type === "mercenary")).toBe(false)
		expect(state.actors.enclaves.founded).toHaveLength(0)
	})

	it("is deterministic for a seed", () => {
		expect(STATE.hash(game())).toBe(STATE.hash(game()))
	})
})

describe("trader enclaves", () => {
	it("sells a resource deal for energy: monthly resource inflow, monthly energy drain, trust and yearly trust, then it expires", () => {
		const state = game()
		const xuracorp = enclaveOf(state, "xuracorp")
		enrich(state, 10000)
		const row = TABLE.offers.find((entry) => entry.id === "xuracorp-deal-2")!
		expect(row.costTiers).toEqual([{ minPops: 0, cost: 1000 }])
		expect(row.flows).toEqual([{ resource: "nebular-gas", perMonth: 2 }, { resource: "energy", perMonth: -20 }])
		expect(deal(state, xuracorp, { kind: "offer", offer: row.id })).toEqual({ accepted: false, reason: "no-contact" })
		meet(state, xuracorp)
		const trust = TRUST.of({ state, holder: xuracorp, target: A })
		expect(deal(state, xuracorp, { kind: "offer", offer: row.id })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources.energy).toBe(9000)
		expect(TRUST.of({ state, holder: xuracorp, target: A })).toBe(trust + row.trustGain)
		const gas = state.stockpiles[A]!.resources["nebular-gas"]
		state.day = 0
		ENCLAVES.month({ state })
		expect(state.stockpiles[A]!.resources["nebular-gas"]).toBe(gas + 2)
		expect(state.stockpiles[A]!.resources.energy).toBe(9000 - 20)
		const before = TRUST.of({ state, holder: xuracorp, target: A })
		state.day = 3 * 30
		ENCLAVES.month({ state })
		expect(TRUST.of({ state, holder: xuracorp, target: A })).toBe(before + row.yearlyTrust)
		state.day = row.days
		ENCLAVES.month({ state })
		expect(state.actors.enclaves.deals).toHaveLength(0)
		expect(state.stockpiles[A]!.resources["nebular-gas"]).toBe(gas + 4)
	})

	it("sells each trader enclave its own resource at the file prices", () => {
		const state = game()
		const prices = TABLE.offers.filter((entry) => ["xuracorp", "riggan", "muutagan"].includes(entry.enclave)).map((entry) => [entry.id, entry.costTiers[0]!.cost, entry.flows[0]!.resource, entry.flows[0]!.perMonth, entry.exclusive])
		expect(prices.filter((entry) => entry[0] === "riggan-deal-5")).toEqual([["riggan-deal-5", 2500, "volatile-particulates", 5, true]])
		expect(prices.filter((entry) => entry[0] === "muutagan-deal-3")).toEqual([["muutagan-deal-3", 1500, "lattice-crystals", 3, false]])
		expect(prices).toHaveLength(15)
		meet(state, enclaveOf(state, "riggan"))
		enrich(state, 10000)
		expect(deal(state, enclaveOf(state, "riggan"), { kind: "offer", offer: "xuracorp-deal-1" })).toEqual({ accepted: false, reason: "wrong-enclave" })
	})

	it("keeps the two largest deals exclusive of any deal already running", () => {
		const state = game()
		const riggan = enclaveOf(state, "riggan")
		meet(state, riggan)
		enrich(state, 100000)
		expect(deal(state, riggan, { kind: "offer", offer: "riggan-deal-1" })).toEqual({ accepted: true })
		expect(deal(state, riggan, { kind: "offer", offer: "riggan-deal-3" })).toEqual({ accepted: true })
		expect(deal(state, riggan, { kind: "offer", offer: "riggan-deal-4" })).toEqual({ accepted: false, reason: "offer-active" })
		expect(deal(state, riggan, { kind: "offer", offer: "riggan-deal-1" })).toEqual({ accepted: false, reason: "offer-active" })
	})

	it("lets the AI buy the largest sustainable deal, only while its stock of that resource is short", () => {
		const state = game()
		const mutagan = enclaveOf(state, "muutagan")
		meet(state, mutagan)
		const stock = state.stockpiles[A]!
		stock.resources.energy = 1e6
		stock.resources["lattice-crystals"] = 0
		stock.net.energy = 25
		AI_ENCLAVES.step({ state })
		expect(state.actors.enclaves.deals.filter((entry) => entry.empire === A).map((entry) => entry.offer)).toEqual(["muutagan-deal-2"])
		const stocked = game()
		meet(stocked, enclaveOf(stocked, "muutagan"))
		stocked.stockpiles[A]!.resources.energy = 1e6
		stocked.stockpiles[A]!.resources["lattice-crystals"] = 1e4
		stocked.stockpiles[A]!.net.energy = 100
		AI_ENCLAVES.step({ state: stocked })
		expect(stocked.actors.enclaves.deals.filter((entry) => entry.empire === A)).toHaveLength(0)
	})
})

describe("curator and artisan offers", () => {
	it("needs contact, then sells the patron deal for energy, raises trust and unity output, and expires", () => {
		const state = game()
		const artisan = enclaveOf(state, "artisan")
		enrich(state, 10000)
		expect(deal(state, artisan, { kind: "offer", offer: "artisan-patron" })).toEqual({ accepted: false, reason: "no-contact" })
		meet(state, artisan)
		const before = MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })["unity-output"] ?? 0
		const trust = TRUST.of({ state, holder: artisan, target: A })
		expect(deal(state, artisan, { kind: "offer", offer: "artisan-patron" })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources.energy).toBeLessThan(10000)
		expect(TRUST.of({ state, holder: artisan, target: A })).toBeGreaterThan(trust)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })["unity-output"] ?? 0).toBeGreaterThan(before)
		expect(deal(state, artisan, { kind: "offer", offer: "artisan-patron" })).toEqual({ accepted: false, reason: "offer-active" })
		state.day += 3600
		ENCLAVES.month({ state })
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })["unity-output"] ?? 0).toBe(before)
	})

	it("sells the salvager insight at trust 10 and the overdrive only from trust 50, each for its modifier", () => {
		const state = game()
		const salvager = enclaveOf(state, "salvager")
		enrich(state, 10000)
		meet(state, salvager)
		expect(deal(state, salvager, { kind: "offer", offer: "salvager-overdrive" })).toEqual({ accepted: false, reason: "low-trust" })
		TRUST.add({ state, holder: salvager, target: A, amount: 60 })
		const speed = MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })["research-speed:engineering"] ?? 0
		expect(deal(state, salvager, { kind: "offer", offer: "salvager-insight" })).toEqual({ accepted: true })
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: A } })["research-speed:engineering"] ?? 0).toBeCloseTo(speed + 0.075, 10)
		expect(deal(state, salvager, { kind: "offer", offer: "salvager-overdrive" })).toEqual({ accepted: true })
		expect(deal(state, salvager, { kind: "offer", offer: "salvager-insight" })).toEqual({ accepted: false, reason: "offer-active" })
		expect(deal(state, enclaveOf(state, "artisan"), { kind: "offer", offer: "salvager-insight" })).toEqual({ accepted: false, reason: "no-contact" })
	})

	it("sells the shroudwalker psionic theory progress, beacon tunnel and divination (M46)", () => {
		const state = game()
		const walker = enclaveOf(state, "shroudwalker")
		enrich(state, 100000)
		state.stockpiles[A]!.resources.influence = 1000
		meet(state, walker)
		expect(deal(state, walker, { kind: "offer", offer: "shroudwalker-psionic-theory" })).toEqual({ accepted: false, reason: "low-trust" })
		TRUST.add({ state, holder: walker, target: A, amount: 100 })
		expect(deal(state, walker, { kind: "offer", offer: "shroudwalker-psionic-theory" })).toEqual({ accepted: true })
		expect(state.research[A]!.banked["psionic-theory"]).toBeCloseTo(0.25, 10)
		expect(deal(state, walker, { kind: "offer", offer: "shroudwalker-shroud-beacon" })).toEqual({ accepted: true })
		expect(ACTOR_LANES.isBypass({ state, a: state.galaxy.homes[A]!, b: state.galaxy.homes[walker]! })).toBe(true)
		expect(state.actors.bypasses.some((entry) => entry.kind === "tunnel")).toBe(true)
		expect(deal(state, walker, { kind: "offer", offer: "shroudwalker-divination" })).toEqual({ accepted: true })
		expect(state.situations.active.some((entry) => entry.empire === A && entry.type.startsWith("divination-"))).toBe(true)
	})

	it("refuses a festival below the trust floor and a curator offer from the wrong enclave", () => {
		const state = game()
		const artisan = enclaveOf(state, "artisan")
		const curator = enclaveOf(state, "curator")
		enrich(state, 10000)
		meet(state, artisan)
		meet(state, curator)
		expect(deal(state, artisan, { kind: "offer", offer: "artisan-festival" })).toEqual({ accepted: false, reason: "low-trust" })
		expect(deal(state, artisan, { kind: "offer", offer: "curator-insight" })).toEqual({ accepted: false, reason: "wrong-enclave" })
		expect(deal(state, curator, { kind: "offer", offer: "curator-insight" })).toEqual({ accepted: true })
	})

	it("lets the AI buy offers only when energy covers the afford factor", () => {
		const poor = game()
		const rich = game()
		for (const state of [poor, rich]) {
			meet(state, enclaveOf(state, "curator"))
			state.stockpiles[A]!.resources.energy = 0
		}
		enrich(poor, 500 * C.canAffordFactor - 1)
		enrich(rich, 500 * C.canAffordFactor)
		AI_ENCLAVES.step({ state: poor })
		AI_ENCLAVES.step({ state: rich })
		expect(poor.actors.enclaves.deals).toHaveLength(0)
		expect(rich.actors.enclaves.deals.filter((entry) => entry.offer === "curator-insight")).toHaveLength(1)
	})
})

describe("mercenary enclaves", () => {
	it("refuses a founding while the empire lacks enclave capacity, a big enough fleet or the stock", () => {
		const state = game()
		const founder = founderOf(state)
		const fleet = prepare(state, founder)
		expect(found(state, founder, fleet)).toEqual({ accepted: false, reason: "no-capacity" })
		state.governments[founder]!.civics.push("warrior-culture")
		const target = state.fleets.fleets.find((entry) => entry.id === fleet)!
		const kept = target.ships.splice(1)
		expect(found(state, founder, fleet)).toEqual({ accepted: false, reason: "not-eligible" })
		target.ships.push(...kept)
		state.stockpiles[founder]!.resources.alloys = F.alloys - 1
		expect(found(state, founder, fleet)).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[founder]!.resources.alloys = 1e6
		expect(found(state, founder, fleet)).toEqual({ accepted: true })
	})

	it("founds an enclave at the fleet's system with the fleet, trust 30 for the founder and the files' price", () => {
		const state = game()
		const founder = founderOf(state)
		state.governments[founder]!.civics.push("warrior-culture")
		const fleetId = prepare(state, founder)
		const system = state.fleets.fleets.find((entry) => entry.id === fleetId)!.system
		const stock = state.stockpiles[founder]!.resources
		const before = { energy: stock.energy, alloys: stock.alloys, influence: stock.influence }
		expect(found(state, founder, fleetId)).toEqual({ accepted: true })
		const enclave = enclaveOf(state, "mercenary")
		expect(state.galaxy.homes[enclave]).toBe(system)
		expect(state.galaxy.systemOwner[system]).toBe(founder)
		expect(state.fleets.fleets.find((entry) => entry.id === fleetId)!.empire).toBe(enclave)
		expect(MERCENARIES.idle({ state, enclave }).map((entry) => entry.id)).toEqual([fleetId])
		expect(TRUST.of({ state, holder: enclave, target: founder })).toBe(F.trust)
		expect(RELATIONS.hasContact({ state, a: founder, b: enclave })).toBe(true)
		expect([before.energy - stock.energy, before.alloys - stock.alloys, before.influence - stock.influence]).toEqual([F.energy, F.alloys, F.influence])
		expect(state.leaders[founder]!.roster.some((leader) => leader.assignment.kind === "fleet" && leader.assignment.id === fleetId)).toBe(false)
		expect(state.actors.enclaves.founded).toEqual([{ enclave, founder, day: state.day }])
		expect(ENCLAVE_FOUNDING.held({ state, empire: founder })).toBe(1)
		expect(found(state, founder, prepare(state, founder))).toEqual({ accepted: false, reason: "no-capacity" })
	})

	it("lets the AI found one when it holds the capacity and a ready fleet, and the militarist weights make it near certain", () => {
		const state = game()
		const founder = founderOf(state)
		state.governments[founder]!.civics.push("warrior-culture")
		state.governments[founder]!.ethics = ["fanatic-martial"]
		prepare(state, founder)
		for (let month = 0; month < 36 && state.actors.enclaves.founded.length === 0; month++) {
			state.day = month * 30
			AI_ENCLAVES.step({ state })
		}
		expect(state.actors.enclaves.founded.map((entry) => entry.founder)).toEqual([founder])
	})

	it("keeps the AI from hiring a new enclave for a year, then hires a fleet for a power-based price, switches its owner, and gives it back after the contract", () => {
		const state = game()
		const { enclave: merc } = foundMercenary(state)
		meet(state, merc)
		expect(MERCENARIES.delayed({ state, enclave: merc })).toBe(true)
		state.day += F.hireDelayDays
		expect(MERCENARIES.delayed({ state, enclave: merc })).toBe(false)
		const fleet = MERCENARIES.idle({ state, enclave: merc })[0]!
		const ships = fleet.ships.map((ship) => ship.id)
		const price = MERCENARIES.price({ state, empire: A, enclave: merc, fleet })
		enrich(state, price * C.canAffordFactor - 1)
		expect(deal(state, merc, { kind: "hire", fleet: fleet.id })).toEqual({ accepted: false, reason: "unaffordable" })
		enrich(state, price * C.canAffordFactor)
		expect(deal(state, merc, { kind: "hire", fleet: fleet.id })).toEqual({ accepted: true })
		expect(fleet.empire).toBe(A)
		expect(state.stockpiles[A]!.resources.energy).toBeCloseTo(price * (C.canAffordFactor - 1), 6)
		const contract = state.actors.enclaves.contracts[0]!
		expect(contract.until).toBe(state.day + C.rentDays)
		const design = state.designs[A]!.designs[fleet.ships[0]!.design]!
		expect(design.stats.navalSize).toBeGreaterThan(0)
		state.day = contract.until - 1
		ENCLAVES.month({ state })
		expect(state.actors.enclaves.contracts).toHaveLength(1)
		state.day = contract.until
		ENCLAVES.month({ state })
		expect(state.actors.enclaves.contracts).toHaveLength(0)
		const back = state.fleets.fleets.filter((entry) => entry.ships.some((ship) => ships.includes(ship.id)))
		expect(back.every((entry) => entry.empire === merc)).toBe(true)
		expect(back.flatMap((entry) => entry.ships).map((ship) => ship.id).sort()).toEqual(ships.sort())
	})

	it("extends a contract only inside the last window and costs the extension fraction of power", () => {
		const state = game()
		const { enclave: merc } = foundMercenary(state)
		meet(state, merc)
		enrich(state, 1e12)
		const fleet = MERCENARIES.idle({ state, enclave: merc })[0]!
		deal(state, merc, { kind: "hire", fleet: fleet.id })
		const contract = state.actors.enclaves.contracts[0]!
		expect(deal(state, merc, { kind: "extend", contract: contract.id })).toEqual({ accepted: false, reason: "too-early" })
		state.day = contract.until - C.prolongWindowDays
		const until = contract.until
		expect(deal(state, merc, { kind: "extend", contract: contract.id })).toEqual({ accepted: true })
		expect(contract.until).toBe(until + C.prolongDays)
	})

	it("stands rebuilt fleets at the founded enclave after the rebuild months, sized by the extracted shares", () => {
		const state = game()
		const { enclave: merc } = foundMercenary(state)
		expect(MERCENARIES.idle({ state, enclave: merc })).toHaveLength(1)
		state.day += C.rebuildMonths * 30
		ENCLAVES.month({ state })
		const idle = MERCENARIES.idle({ state, enclave: merc })
		expect(idle).toHaveLength(2)
		expect(idle.every((fleet) => fleet.system === state.galaxy.homes[merc])).toBe(true)
	})
})
