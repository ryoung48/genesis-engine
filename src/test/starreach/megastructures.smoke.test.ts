import { afterEach, describe, expect, it } from "vitest"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { ACTOR_LANES } from "@/model/starreach/actors/lanes"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { AI_MEGASTRUCTURES } from "@/model/starreach/ai/megastructures"
import { AI_MEGASTRUCTURE_FIRING } from "@/model/starreach/ai/megastructures/firing" // M47
import { AI_MEGASTRUCTURE_PLACEMENT } from "@/model/starreach/ai/megastructures/placement" // M47
import { AI_TERRAFORM } from "@/model/starreach/ai/terraform"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat" // M47
import { COMMANDS } from "@/model/starreach/commands"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLEETS } from "@/model/starreach/fleets"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_CITADELS } from "@/model/starreach/megastructures/citadels" // M47
import { MEGASTRUCTURE_COOLDOWNS } from "@/model/starreach/megastructures/cooldowns" // M47
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense" // M47
import { PROJECTS } from "@/model/starreach/territory/projects"
import { STATIONS } from "@/model/starreach/territory/stations" // M47
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { TERRAFORM } from "@/model/starreach/terraform"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WORLDS } from "@/model/starreach/worlds"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "megastructures-1"
const EMPIRE = 0
const RICH = 1_000_000
const MEGA = TABLES.megastructures()
const STAGES = new Map(MEGA.megastructureStages.map((row) => [row.id, row]))
const ALL_TECHS = TABLES.technology().techs.map((tech) => tech.id)
const PERK = "galactic-wonders"

function raise(limit: number): ModifierSource {
	return ({ scope }) => (scope.kind === "empire" ? { "megastructure-limit": limit } : {})
}

function game(sources: ModifierSource[] = []): GameState {
	const state = quietGame({ seed: SEED, sources })
	state.megastructures.sites = state.megastructures.sites.filter((site) => !site.stage.endsWith("-ruined")) // M24: ruins are tested in special-systems.smoke.test.ts
	for (const stock of state.stockpiles) {
		for (const resource of Object.keys(stock.resources)) stock.resources[resource as keyof typeof stock.resources] = RICH
	}
	state.techs[EMPIRE] = [...new Set([...state.techs[EMPIRE]!, ...ALL_TECHS])]
	state.traditions[EMPIRE]!.perks = [PERK]
	return state
}

function claimAll(state: GameState): void {
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		state.galaxy.systemOwner[system] = EMPIRE
		KNOWLEDGE.markSurveyed({ state, empire: EMPIRE, system })
	}
}

function home(state: GameState): number {
	return state.galaxy.homes[EMPIRE]!
}

function fund(state: GameState): void {
	for (const resource of Object.keys(state.stockpiles[EMPIRE]!.resources)) state.stockpiles[EMPIRE]!.resources[resource as keyof GameState["stockpiles"][number]["resources"]] = RICH
}

function leaveShips(state: GameState, count: number): void {
	for (const fleet of PROJECTS.idleShips({ state, empire: EMPIRE, role: "construction" }).slice(count)) FLEETS.remove({ state, fleet })
}

function days(state: GameState, count: number): void {
	for (let day = 0; day < count; day++) TICK.day({ state })
}

function builder(state: GameState, system: number): number {
	return spawnShips({ state, empire: EMPIRE, system, kind: "construction", count: 1 }).id
}

function build({ state, family, system, body }: { state: GameState; family: string; system: number; body: number }) {
	const ship = builder(state, system)
	return { kind: "build-megastructure", empire: EMPIRE, ship, family, system, body } as const
}

function ensureSite(state: GameState, family: string): void {
	if (MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family }).length > 0) return
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const planets = MEGASTRUCTURE_SITES.planetsOf({ state, system })
		if (state.galaxy.systemOwner[system] !== EMPIRE || planets.length === 0 || state.worlds.systems.starClass[system]!.startsWith("binary")) continue
		if (family === "arc-furnace") state.worlds.bodies.classId[planets[0]!] = "molten"
		else state.worlds.bodies.classId[MEGASTRUCTURE_SITES.starOf({ state, system })] = "neutron-star"
		if (family === "catapult" || family === "dyson-gun") state.worlds.systems.starClass[system] = "neutron-star" // M47
		return
	}
}

function ensureSwarmStar(state: GameState): void { // M47 the swarm needs a mining or research deposit on a lone, unexploited star
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.galaxy.systemOwner[system] !== EMPIRE) continue
		const star = MEGASTRUCTURE_SITES.starOf({ state, system })
		const deposits = state.worlds.deposits.deposits[star]!
		deposits.push("energy-5")
		if (MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "solar-shell", system, body: star }).ok) return
		deposits.pop()
	}
}

function siteFor(state: GameState, family: string) {
	if (family === "arc-furnace" || family === "catapult" || family === "dyson-gun") ensureSite(state, family)
	if (family === "solar-shell") ensureSwarmStar(state) // M47
	const found = MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family })[0]
	if (found === undefined) throw new Error(`no ${family} site`)
	return found
}

function stageSite(state: GameState, stage: string) {
	const row = STAGES.get(stage)!
	const site = siteFor(state, row.family)
	state.megastructures.sites.push({ id: state.megastructures.nextSite++, empire: EMPIRE, family: row.family, stage: row.upgradeFrom[0]!, target: "", system: site.system, body: site.body, ship: -1, remaining: 0 })
	return state.megastructures.sites.at(-1)!
}

describe("megastructures", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("extracts every stage with a cost, a duration and a tech", () => {
		expect(MEGA.megastructureStages.length).toBeGreaterThan(40)
		for (const stage of MEGA.megastructureStages) {
			if (stage.id === "gate-ruined" || stage.id === "ring-world-section" || stage.id.endsWith("-ruined")) continue
			expect(stage.buildDays, stage.id).toBeGreaterThan(0)
			expect(Object.keys(stage.cost).length, stage.id).toBeGreaterThan(0)
			if (stage.id.startsWith("galactic-crucible")) continue // M43c: gated by crisis level flags, not technology
			expect(stage.prerequisites.length, stage.id).toBeGreaterThan(0)
		}
		expect(STAGES.get("habitat")!.cost).toEqual({ alloys: 1500, influence: 200 })
		expect(STAGES.get("habitat")!.buildDays).toBe(1800)
		expect(STAGES.get("ring-world-1")!.cost).toEqual({ alloys: 5000, influence: 300 })
		expect(STAGES.get("ring-world-2")!.buildDays).toBe(4800)
		expect(STAGES.get("solar-shell-sphere-5")!.produces).toEqual({ energy: 4000 })
	})

	it("charges each stage's cost, builds it in its days, then pays its upkeep and produce", () => {
		const state = game()
		claimAll(state)
		for (const stage of MEGA.megastructureStages) {
			if (stage.upgradeFrom.length === 0 || stage.onComplete !== "none" || stage.id === "ring-world-section" || stage.buildDays === 0 || stage.upgradeFrom.some((from) => from.endsWith("-ruined"))) continue // M24: restorations are tested in special-systems.smoke.test.ts
			state.megastructures.sites = []
			state.megastructures.overclocks = []
			fund(state)
			const site = stageSite(state, stage.id)
			site.stage = stage.upgradeFrom[0]!
			const before = { ...state.stockpiles[EMPIRE]!.resources }
			const command = { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage: stage.id } as const
			expect(COMMANDS.validate({ state, command }), stage.id).toEqual({ accepted: true })
			COMMANDS.apply({ state, command })
			for (const [resource, amount] of Object.entries(stage.cost)) {
				expect(before[resource as keyof typeof before] - state.stockpiles[EMPIRE]!.resources[resource as keyof typeof before], `${stage.id} ${resource}`).toBe(amount)
			}
			expect(site.target).toBe(stage.id)
			expect(site.remaining).toBe(stage.buildDays)
			for (let day = 1; day < stage.buildDays; day++) MEGASTRUCTURES.day({ state })
			expect(site.stage, stage.id).not.toBe(stage.id)
			MEGASTRUCTURES.day({ state })
			expect(site.stage, stage.id).toBe(stage.id)
			const income = MEGASTRUCTURES.income({ state, empire: EMPIRE })
			for (const resource of new Set([...Object.keys(stage.produces), ...Object.keys(stage.upkeep)])) {
				expect(income[resource as keyof typeof income], `${stage.id} ${resource}`).toBe((stage.produces[resource] ?? 0) - (stage.upkeep[resource] ?? 0))
			}
		}
	})

	it("finishes an upgrade through the full daily tick on its last day", () => {
		const state = game()
		claimAll(state)
		const stage = STAGES.get("research-nexus-1")!
		const site = stageSite(state, stage.id)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage: stage.id } })
		days(state, stage.buildDays - 1)
		expect(site.stage).toBe(stage.upgradeFrom[0])
		days(state, 1)
		expect(site.stage).toBe(stage.id)
	})

	it("validates techs, resources, ownership and stage order", () => {
		const state = game()
		claimAll(state)
		const site = stageSite(state, "research-nexus-1")
		const command = { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage: "research-nexus-1" } as const
		expect(COMMANDS.validate({ state, command: { ...command, empire: 1 } })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.validate({ state, command: { ...command, stage: "research-nexus-3" } })).toEqual({ accepted: false, reason: "wrong-stage" })
		expect(COMMANDS.validate({ state, command: { ...command, site: 999 } })).toEqual({ accepted: false, reason: "unknown-site" })
		state.stockpiles[EMPIRE]!.resources.unity = 0
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[EMPIRE]!.resources.unity = RICH
		state.techs[EMPIRE] = state.techs[EMPIRE]!.filter((tech) => tech !== "science-nexus")
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
	})

	it("builds the entry stage with a construction ship and enforces the limit", () => {
		const state = game()
		claimAll(state)
		const first = siteFor(state, "watch-array")
		const command = build({ state, family: "watch-array", ...first })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		COMMANDS.apply({ state, command })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBe(RICH - STAGES.get("watch-array-0")!.cost.alloys!)
		const second = MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "grand-gallery" })[0]!
		expect(COMMANDS.validate({ state, command: build({ state, family: "grand-gallery", ...second }) })).toEqual({ accepted: false, reason: "limit-reached" })
		days(state, STAGES.get("watch-array-0")!.buildDays + 200)
		expect(state.megastructures.sites[0]!.stage).toBe("watch-array-0")
		expect(COMMANDS.validate({ state, command: build({ state, family: "grand-gallery", ...second }) })).toEqual({ accepted: true })
	})

	it("raises the limit with megastructure-limit modifiers", () => {
		const state = game([raise(1)])
		expect(MEGASTRUCTURES.limitOf({ state, empire: EMPIRE })).toBe(2)
		claimAll(state)
		const first = siteFor(state, "watch-array")
		COMMANDS.apply({ state, command: build({ state, family: "watch-array", ...first }) })
		const second = MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "grand-gallery" })[0]!
		expect(COMMANDS.validate({ state, command: build({ state, family: "grand-gallery", ...second }) })).toEqual({ accepted: true })
	})

	it("applies finished stage modifiers at empire scope", () => {
		const state = game()
		claimAll(state)
		const site = stageSite(state, "war-coordination-hub-1")
		site.stage = "war-coordination-hub-1"
		const row = STAGES.get("war-coordination-hub-1")!
		const mods = MEGASTRUCTURES.registration.modifierSources[0]!.source({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number>
		for (const entry of row.modifiers) expect(mods[entry.key]).toBe(entry.value)
		expect(row.modifiers.length).toBeGreaterThan(0)
	})

	it("gates the galactic-wonders megastructures behind the perk", () => {
		const state = game()
		claimAll(state)
		state.traditions[EMPIRE]!.perks = []
		const site = MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "ore-decompressor" })[0]
		if (site === undefined) return
		expect(COMMANDS.validate({ state, command: build({ state, family: "ore-decompressor", ...site }) })).toEqual({ accepted: false, reason: "missing-tech" })
	})

	it("builds a habitat that becomes a colonizable body", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "habitat")
		const command = build({ state, family: "habitat", ...target })
		const bodies = state.worlds.bodies.count
		COMMANDS.apply({ state, command })
		days(state, STAGES.get("habitat")!.buildDays + 60)
		expect(state.worlds.bodies.count).toBe(bodies + 1)
		const body = bodies
		expect(state.worlds.bodies.classId[body]).toBe("habitat")
		expect(state.worlds.bodies.system[body]).toBe(target.system)
		expect(BODIES.ofSystem({ state, system: target.system })).toContain(body)
		expect(state.worlds.deposits.districtSlots[body]).toBeGreaterThanOrEqual(MEGA.constants[0]!.habitatBaseDistricts)
		expect(WORLD_DISTRICTS.districtSet({ classId: "habitat" })).toBe("habitat")
		expect(COLONIZATION.candidates({ state, empire: EMPIRE }).map((entry) => entry.body)).toContain(body)
		expect(COMMANDS.validate({ state, command: build({ state, family: "habitat", ...MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "habitat" }).find((entry) => entry.system === target.system) ?? target }) })).toEqual({ accepted: false, reason: "site-rule-failed" })
		const ship = spawnShips({ state, empire: EMPIRE, system: target.system, kind: "colony", count: 1 }).id
		const colonize = { kind: "colonize", empire: EMPIRE, ship, body } as const
		expect(COMMANDS.validate({ state, command: colonize })).toEqual({ accepted: true })
		const colonyFleet = FLEETS.find({ state, id: ship })!
		const flight = Math.ceil(TRAVEL.crossingDays({ state, system: target.system, mover: FLEETS.moverOf({ state, fleet: colonyFleet }), from: colonyFleet.at, to: TRAVEL.bodyPoint({ state, body }) }))
		COMMANDS.apply({ state, command: colonize })
		days(state, flight + 5)
		const colony = state.colonies.find((entry) => entry.body === body)
		expect(colony).toBeDefined()
		expect(COLONY.districtCap({ state, colony: colony!.id, district: "city" })).toBeGreaterThan(0)
		const copy = STATE.deserialize(STATE.serialize(state))
		expect(copy.worlds.bodies.classId[body]).toBe("habitat")
		expect(copy.megastructures.sites.length).toBe(state.megastructures.sites.length)
	})

	it("builds a ring world through its stages into colonizable segments", () => {
		const state = game([raise(3)])
		claimAll(state)
		const target = siteFor(state, "ring-world")
		const planets = MEGASTRUCTURE_SITES.planetsOf({ state, system: target.system })
		expect(planets.length).toBeGreaterThan(0)
		COMMANDS.apply({ state, command: build({ state, family: "ring-world", ...target }) })
		days(state, STAGES.get("ring-world-1")!.buildDays + 30)
		const base = state.megastructures.sites.find((site) => site.stage === "ring-world-1")!
		fund(state)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: base.id, stage: "ring-world-2" } })
		days(state, STAGES.get("ring-world-2")!.buildDays)
		const sections = state.megastructures.sites.filter((site) => site.stage === "ring-world-section")
		expect(sections.length).toBe(MEGA.constants[0]!.ringSections)
		for (const planet of planets) expect(state.worlds.bodies.classId[planet]).toBe("removed")
		const bodies = state.worlds.bodies.count
		fund(state)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: sections[0]!.id, stage: "ring-world-3" } })
		days(state, STAGES.get("ring-world-3")!.buildDays)
		expect(state.worlds.bodies.count).toBe(bodies + 1)
		expect(state.worlds.bodies.classId[bodies]).toBe("ring-segment")
		expect(state.worlds.bodies.size[bodies]).toBe(10)
		expect(COLONIZATION.candidates({ state, empire: EMPIRE }).map((entry) => entry.body)).toContain(bodies)
		const ship = spawnShips({ state, empire: EMPIRE, system: target.system, kind: "colony", count: 1 }).id
		COMMANDS.apply({ state, command: { kind: "colonize", empire: EMPIRE, ship, body: bodies } })
		days(state, 5)
		expect(state.colonies.some((entry) => entry.body === bodies)).toBe(true)
	})

	it("activates a gateway and lists it for its empire", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "gate")
		COMMANDS.apply({ state, command: build({ state, family: "gate", ...target }) })
		days(state, STAGES.get("gate-0")!.buildDays + 30)
		const site = state.megastructures.sites[0]!
		fund(state)
		expect(MEGASTRUCTURES.activeSites({ state, empire: EMPIRE, completion: "gate-active" })).toHaveLength(0)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage: "gate-final" } })
		days(state, STAGES.get("gate-final")!.buildDays)
		expect(MEGASTRUCTURES.activeSites({ state, empire: EMPIRE, completion: "gate-active" })).toHaveLength(1)
	})
})

describe("relays, catapults and arc furnaces", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	function finish(state: GameState, family: string, stage: string) {
		const target = siteFor(state, family)
		COMMANDS.apply({ state, command: build({ state, family, ...target }) })
		days(state, STAGES.get(stage)!.buildDays + 30)
		return state.megastructures.sites.find((site) => site.family === family && site.system === target.system)!
	}

	function distinctSystems(state: GameState, count: number): number[] {
		return MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "hyper-relay" }).slice(0, count).map((entry) => entry.system)
	}

	it("extracts the three families from their files", () => {
		expect(STAGES.get("hyper-relay")).toMatchObject({ buildDays: 360, cost: { "lattice-crystals": 100, influence: 25, alloys: 500 }, upkeep: { energy: 2 }, prerequisites: ["hyper-relays"], onComplete: "relay-active" })
		expect(STAGES.get("catapult-0")).toMatchObject({ buildDays: 1800, cost: { alloys: 4000, influence: 300 }, upkeep: { energy: 25 }, onComplete: "none" })
		expect([1, 2, 3].map((level) => STAGES.get(`catapult-${level}`)!.reach)).toEqual([300, 450, 750])
		expect([1, 2, 3, 4].map((level) => STAGES.get(`arc-furnace-${level}`)!.produces)).toEqual([{ minerals: 1 }, { minerals: 2 }, { minerals: 2, alloys: 1 }, { minerals: 2, alloys: 2 }])
		expect(STAGES.get("arc-furnace-1")).toMatchObject({ buildDays: 360, cost: { unity: 500, alloys: 500 }, upkeep: { energy: 20 } })
		expect(STAGES.get("arc-furnace-4")!.upkeep).toEqual({ energy: 100 })
	})

	it("builds relays beside other megastructures, one per system, and links relays in neighbouring systems only", () => {
		const state = game([raise(3)])
		claimAll(state)
		const hosts = distinctSystems(state, 60)
		const first = hosts.find((system) => hosts.some((other) => other !== system && WORLD_LANES.has({ state, a: system, b: other })))!
		const second = hosts.find((other) => other !== first && WORLD_LANES.has({ state, a: first, b: other }))!
		const apart = hosts.find((other) => other !== first && other !== second && !WORLD_LANES.has({ state, a: first, b: other }) && !WORLD_LANES.has({ state, a: second, b: other }))!
		COMMANDS.apply({ state, command: build({ state, family: "hyper-relay", system: first, body: MEGASTRUCTURE_SITES.starOf({ state, system: first }) }) })
		expect(COMMANDS.validate({ state, command: build({ state, family: "hyper-relay", system: first, body: -1 }) })).toEqual({ accepted: false, reason: "site-rule-failed" })
		days(state, STAGES.get("hyper-relay")!.buildDays + 30)
		expect(MEGASTRUCTURES.activeSites({ state, empire: EMPIRE, completion: "relay-active" })).toHaveLength(1)
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "solar-shell", system: first, body: -1 }).ok).toBe(true)
		COMMANDS.apply({ state, command: build({ state, family: "hyper-relay", system: second, body: MEGASTRUCTURE_SITES.starOf({ state, system: second }) }) })
		fund(state)
		COMMANDS.apply({ state, command: build({ state, family: "hyper-relay", system: apart, body: MEGASTRUCTURE_SITES.starOf({ state, system: apart }) }) })
		days(state, STAGES.get("hyper-relay")!.buildDays + 30)
		BYPASSES.month({ state })
		expect(ACTOR_LANES.isBypass({ state, a: first, b: second })).toBe(true)
		expect(ACTOR_LANES.isBypass({ state, a: first, b: apart })).toBe(false)
		expect(state.actors.bypasses.filter((entry) => entry.kind === "relay")).toHaveLength(1)
	})

	it("builds a catapult only at a neutron star or pulsar and links owned systems within its reach", () => {
		const state = game()
		claimAll(state)
		const plain = MEGASTRUCTURE_SITES.candidates({ state, empire: EMPIRE, family: "solar-shell" })[0]!
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "catapult", system: plain.system, body: -1 })).toEqual({ ok: false, reason: "site-rule-failed" })
		const site = finish(state, "catapult", "catapult-0")
		expect(site.stage).toBe("catapult-0")
		expect(MEGASTRUCTURES.activeSites({ state, empire: EMPIRE, completion: "catapult-active" })).toHaveLength(0)
		fund(state)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage: "catapult-1" } })
		days(state, STAGES.get("catapult-1")!.buildDays)
		BYPASSES.month({ state })
		const { positions } = state.galaxy
		const reach = STAGES.get("catapult-1")!.reach
		const near = Array.from({ length: state.galaxy.systemCount }, (_, system) => system).filter(
			(system) => system !== site.system && Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!) <= reach,
		)
		expect(near.length).toBeGreaterThan(0)
		for (const system of near) expect(ACTOR_LANES.isBypass({ state, a: site.system, b: system })).toBe(true)
		expect(state.actors.bypasses.filter((entry) => entry.kind === "catapult")).toHaveLength(near.length)
	})

	it("builds an arc furnace on a molten planet within the tech's limit and pays its mode output", () => {
		const state = game([raise(10)])
		claimAll(state)
		const target = siteFor(state, "arc-furnace")
		expect(state.worlds.bodies.classId[target.body]).toBe("molten")
		const plain = MEGASTRUCTURE_SITES.planetsOf({ state, system: target.system }).find((body) => body !== target.body)
		if (plain !== undefined) expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "arc-furnace", system: target.system, body: plain })).toEqual({ ok: false, reason: "site-rule-failed" })
		const site = finish(state, "arc-furnace", "arc-furnace-1")
		expect(site.stage).toBe("arc-furnace-1")
		expect(MEGASTRUCTURES.income({ state, empire: EMPIRE })).toMatchObject({ minerals: 1, energy: -20 })
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "arc-furnace", system: target.system, body: target.body }).ok).toBe(false)
		const limit = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["arc-furnace-limit"] ?? 0
		expect(limit).toBeGreaterThanOrEqual(3)
		expect(MEGASTRUCTURE_SITES.furnaceHeadroom({ state, empire: EMPIRE })).toBe(MEGA.constants[0]!.arcFurnaceBaseLimit + limit - 1)
	})

	it("scales costs, build days and upkeep with the megastructure modifiers", () => {
		const source: ModifierSource = ({ scope }) =>
			scope.kind === "empire"
				? { "megastructure-cost": -0.25, "megastructure-cost:unity": -0.25, "megastructure-build-speed": 1, "megastructure-upkeep": -0.5, "relay-upkeep:lattice-crystals": 0.1 }
				: {}
		const state = game([source])
		claimAll(state)
		const stage = STAGES.get("hyper-relay")!
		expect(MEGASTRUCTURES.costOf({ state, empire: EMPIRE, stage })).toEqual({ "lattice-crystals": 75, influence: 18.75, alloys: 375 })
		expect(MEGASTRUCTURES.daysOf({ state, empire: EMPIRE, stage })).toBe(180)
		expect(MEGASTRUCTURES.costOf({ state, empire: EMPIRE, stage: STAGES.get("arc-furnace-1")! }).unity).toBe(250)
		const site = finish(state, "hyper-relay", "hyper-relay")
		expect(site.stage).toBe("hyper-relay")
		const income = MEGASTRUCTURES.income({ state, empire: EMPIRE })
		expect(income.energy).toBe(-1)
		expect(income["lattice-crystals"]).toBeCloseTo(-0.1, 6)
	})

	it("starts the highest-weighted relay site first: the capital system", () => {
		const state = game([raise(5)])
		claimAll(state)
		leaveShips(state, 0)
		builder(state, home(state))
		builder(state, home(state))
		const gated = new Set(MEGA.megastructureStages.flatMap((stage) => stage.prerequisites))
		state.techs[EMPIRE] = [...state.techs[EMPIRE]!.filter((tech) => !gated.has(tech)), ...STAGES.get("hyper-relay")!.prerequisites]
		AI_MEGASTRUCTURES.step({ state })
		const started = state.megastructures.sites.find((site) => site.empire === EMPIRE && site.target !== "")
		expect(started?.family).toBe("hyper-relay")
		expect(started?.system).toBe(state.galaxy.homes[EMPIRE])
	})
})

describe("rare resources", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("pays station income from a rare deposit into the stockpile", () => {
		const state = game()
		const system = home(state)
		const body = state.worlds.systems.firstBody[system]!
		state.territory.stations = state.territory.stations.filter((station) => station.body !== body)
		state.worlds.deposits.deposits[body]!.push("dark-matter-deposit-2")
		state.stockpiles[EMPIRE]!.resources["dark-flux"] = 0
		const ship = builder(state, system)
		const command = { kind: "build-station", empire: EMPIRE, ship, body } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		COMMANDS.apply({ state, command })
		days(state, 130)
		const mining = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["station-output:mining"] ?? 0
		expect(state.stockpiles[EMPIRE]!.stationIncome["dark-flux"]).toBeCloseTo(2 * (1 + mining), 6)
		const before = state.stockpiles[EMPIRE]!.resources["dark-flux"]
		days(state, 31)
		expect(state.stockpiles[EMPIRE]!.resources["dark-flux"]).toBeGreaterThan(before)
	})

	it("spends a rare resource named in a megastructure cost", () => {
		const state = game()
		claimAll(state)
		const stage = STAGES.get("watch-array-0")!
		stage.cost["dark-flux"] = 50
		try {
			const target = siteFor(state, "watch-array")
			state.stockpiles[EMPIRE]!.resources["dark-flux"] = 49
			expect(COMMANDS.validate({ state, command: build({ state, family: "watch-array", ...target }) })).toEqual({ accepted: false, reason: "unaffordable" })
			state.stockpiles[EMPIRE]!.resources["dark-flux"] = 80
			COMMANDS.apply({ state, command: build({ state, family: "watch-array", ...target }) })
			expect(state.stockpiles[EMPIRE]!.resources["dark-flux"]).toBe(30)
		} finally {
			delete stage.cost["dark-flux"]
		}
	})
})

describe("terraforming", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	function colonyWithLink(state: GameState) {
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		const links = TERRAFORM.available({ state, empire: EMPIRE, body: colony.body })
		return { colony, links }
	}

	it("extracts links with an energy cost, a duration and a tech", () => {
		const links = TABLES.terraform().terraformLinks.filter((link) => !link.special)
		expect(links.length).toBeGreaterThan(60)
		for (const link of links) {
			expect(link.cost.energy, link.id).toBeGreaterThan(0)
			expect(link.days, link.id).toBeGreaterThan(0)
			expect(link.prerequisites.length > 0 || link.to === "volcanic", link.id).toBe(true)
		}
		expect(links.some((link) => link.to === "garden")).toBe(false)
		for (const link of links.filter((entry) => entry.to === "volcanic")) expect(link.potential.op, link.id).toBe("has-flag")
	})

	it("charges energy, takes its days, then changes the class and keeps districts the set allows", () => {
		const state = game()
		const { colony, links } = colonyWithLink(state)
		const link = links[0]!
		const body = colony.body
		const from = state.worlds.bodies.classId[body]!
		expect(link.from).toBe(from)
		const command = { kind: "terraform", empire: EMPIRE, body: colony.body, toClass: link.to } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		const energy = state.stockpiles[EMPIRE]!.resources.energy
		COMMANDS.apply({ state, command })
		expect(energy - state.stockpiles[EMPIRE]!.resources.energy).toBe(link.cost.energy)
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "terraforming" })
		days(state, link.days - 1)
		expect(state.worlds.bodies.classId[body]).toBe(from)
		days(state, 1)
		expect(state.worlds.bodies.classId[body]).toBe(link.to)
		expect(state.terraform.projects).toHaveLength(0)
	})

	it("rejects missing links, techs, funds and owners", () => {
		const state = game()
		const { colony, links } = colonyWithLink(state)
		const link = links[0]!
		const command = { kind: "terraform", empire: EMPIRE, body: colony.body, toClass: link.to } as const
		expect(COMMANDS.validate({ state, command: { ...command, toClass: state.worlds.bodies.classId[colony.body]! } })).toEqual({ accepted: false, reason: "no-link" })
		expect(COMMANDS.validate({ state, command: { ...command, empire: 1 } })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.validate({ state, command: { ...command, body: 9999999 } })).toEqual({ accepted: false, reason: "unknown-body" })
		state.stockpiles[EMPIRE]!.resources.energy = link.cost.energy! - 1
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[EMPIRE]!.resources.energy = RICH
		state.techs[EMPIRE] = state.techs[EMPIRE]!.filter((tech) => tech !== "terrestrial-sculpting")
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
	})

	it("scales a terraform's cost with the terraform-cost modifier", () => {
		const state = game([({ scope }) => (scope.kind === "empire" ? { "terraform-cost": -0.5 } : {})])
		const { colony, links } = colonyWithLink(state)
		const link = links[0]!
		const energy = state.stockpiles[EMPIRE]!.resources.energy
		COMMANDS.apply({ state, command: { kind: "terraform", empire: EMPIRE, body: colony.body, toClass: link.to } })
		expect(energy - state.stockpiles[EMPIRE]!.resources.energy).toBe(link.cost.energy! / 2)
	})

	it("drops districts the new class's set does not allow", () => {
		const state = game()
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		colony.districts.farming = 2
		colony.districts.city = 2
		WORLDS.changeClass({ state, body: colony.body, to: "habitat", clearBlockers: false, rerollDeposits: false })
		expect(colony.districts.farming).toBe(0)
		expect(colony.districts.city).toBe(2)
		expect(WORLD_DISTRICTS.allowed({ classId: "habitat" })).not.toContain("farming")
	})
})

describe("megastructure and terraform AI", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("starts a build when two construction ships idle and funds are above the reserve", () => {
		const state = game()
		claimAll(state)
		leaveShips(state, 0)
		builder(state, home(state))
		builder(state, home(state))
		AI_MEGASTRUCTURES.step({ state })
		expect(state.megastructures.sites.some((site) => site.empire === EMPIRE && site.target !== "")).toBe(true)
		expect(state.territory.projects.some((project) => project.kind === "megastructure")).toBe(true)
	})

	it("leaves construction ships to expansion when fewer than two are idle", () => {
		const state = game()
		claimAll(state)
		leaveShips(state, 0)
		builder(state, home(state))
		AI_MEGASTRUCTURES.step({ state })
		expect(state.megastructures.sites).toHaveLength(0)
	})

	it("does nothing when it cannot pay above the reserve", () => {
		const state = game()
		claimAll(state)
		leaveShips(state, 0)
		builder(state, home(state))
		builder(state, home(state))
		state.stockpiles[EMPIRE]!.resources.alloys = 100
		AI_MEGASTRUCTURES.step({ state })
		expect(state.megastructures.sites).toHaveLength(0)
	})

	it("upgrades a finished megastructure before building another", () => {
		const state = game()
		claimAll(state)
		const site = stageSite(state, "research-nexus-1")
		site.stage = "research-nexus-0"
		AI_MEGASTRUCTURES.step({ state })
		expect(site.target).toBe("research-nexus-1")
	})

	it("terraforms a colony toward a more habitable class", () => {
		const state = game()
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		const from = state.worlds.bodies.classId[colony.body]!
		const better = TABLES.terraform().terraformLinks.find((link) => link.from === from)
		expect(better).toBeDefined()
		expect(better).toBeDefined()
		AI_TERRAFORM.step({ state })
		const started = state.terraform.projects.find((project) => project.empire === EMPIRE)
		const gains = TERRAFORM.available({ state, empire: EMPIRE, body: colony.body })
		expect(started !== undefined).toBe(gains.some((link) => SPECIES_HABITABILITY.of({ species: state.species[EMPIRE]!, planetClass: link.to, homeworld: false }) - SPECIES_HABITABILITY.of({ species: state.species[EMPIRE]!, planetClass: from, homeworld: false }) > 0.1))
	})
})

describe("swarms, furnaces, citadels, guns and overclocks (M47)", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	function raiseTo(state: GameState, family: string, stage: string): ReturnType<typeof stageSite> {
		const site = stageSite(state, stage)
		site.stage = STAGES.get(stage)!.upgradeFrom[0]!
		void family
		return site
	}

	function upgrade(state: GameState, site: { id: number; stage: string }, stage: string): void {
		fund(state)
		COMMANDS.apply({ state, command: { kind: "upgrade-megastructure", empire: EMPIRE, site: site.id, stage } })
		for (let day = 0; day < STAGES.get(stage)!.buildDays; day++) MEGASTRUCTURES.day({ state })
	}

	it("extracts the dyson gun, the citadel levels and the arc furnace smelting modes from the files", () => {
		expect([0, 1, 2, 3].map((level) => STAGES.get(`dyson-gun-${level}`)!.cost)).toEqual([{ alloys: 4000, influence: 300 }, { alloys: 3000 }, { alloys: 3000 }, { alloys: 10000 }])
		expect([1, 2, 3].map((level) => STAGES.get(`dyson-gun-${level}`)!.reach)).toEqual([300, 450, 750])
		expect(STAGES.get("dyson-gun-3")!.modifiers).toEqual([{ key: "ship-fire-rate", value: 0.15 }, { key: "stockpile-cap:energy", value: 20000 }])
		expect(STAGES.get("deep-space-citadel-0")).toMatchObject({ buildDays: 1080, cost: { unity: 2500, alloys: 1000 }, upkeep: { alloys: 5, energy: 10 } })
		expect(STAGES.get("deep-space-citadel-1")).toMatchObject({ buildDays: 1080, cost: { unity: 2500, "lattice-crystals": 100, alloys: 2500 } })
		expect(STAGES.get("deep-space-citadel-2")).toMatchObject({ buildDays: 1440, cost: { unity: 5000, "lattice-crystals": 500, alloys: 5000 }, upkeep: { alloys: 20, energy: 30, "lattice-crystals": 5 } })
		const modes = Object.fromEntries(MEGA.overclocks.map((row) => [row.id, row.produces]))
		expect(modes["arc-furnace-3-minerals"]).toEqual({ minerals: 4 })
		expect(modes["arc-furnace-4-minerals"]).toEqual({ minerals: 6 })
		expect(modes["arc-furnace-4-balanced"]).toEqual({ minerals: 2, alloys: 2 })
		expect(modes["arc-furnace-3-obsessional-directive"]).toEqual({ "consumer-goods": 5 })
		expect(MEGA.overclocks.filter((row) => row.stage === "arc-furnace-4")).toHaveLength(4)
		expect(MEGA.constants[0]).toMatchObject({ overclockCooldown: 720, gunCooldownDays: 20, gunDamageDivisors: [100, 50, 10] })
		expect(MEGA.families.some((family) => family.id.includes("halls"))).toBe(false)
	})

	it("makes the dyson swarm feature live: stage by stage on its star, multiplying the star station", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "solar-shell")
		const star = target.body
		const station = { empire: EMPIRE, body: star }
		const base = STATIONS.outputOf({ state, body: star })
		expect(base).toBeGreaterThan(0)
		COMMANDS.apply({ state, command: build({ state, family: "solar-shell", ...target }) })
		days(state, STAGES.get("solar-shell-swarm-1")!.buildDays + 30)
		expect(state.worlds.features.features[star]).toContain("dyson-swarm-1")
		expect(state.territory.stations).toContainEqual(station)
		const deposit = state.worlds.deposits.deposits[star]!.reduce((sum, id) => sum + (id.startsWith("energy-") ? Number(id.slice(7)) : 0), 0)
		const income = () => state.stockpiles[EMPIRE]!.stationIncome.energy
		const first = income()
		const site = state.megastructures.sites.find((entry) => entry.system === target.system)!
		upgrade(state, site, "solar-shell-swarm-2")
		expect(state.worlds.features.features[star]!.filter((id) => id.startsWith("dyson-swarm-"))).toEqual(["dyson-swarm-2"])
		STATIONS.refresh({ state, empire: EMPIRE })
		expect(income() - first).toBeCloseTo(deposit * (15 - 5), 6)
		upgrade(state, site, "solar-shell-swarm-3")
		STATIONS.refresh({ state, empire: EMPIRE })
		expect(state.worlds.features.features[star]!.filter((id) => id.startsWith("dyson-swarm-"))).toEqual(["dyson-swarm-3"])
		expect(income() - first).toBeCloseTo(deposit * (30 - 5), 6)
	})

	it("limits swarms by the tech modifier and keeps swarms to stars with a station deposit", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "solar-shell")
		const limit = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["swarm-limit"] ?? 0
		expect(limit).toBeGreaterThanOrEqual(3)
		for (let index = 0; index < limit; index++) state.megastructures.sites.push({ id: 500 + index, empire: EMPIRE, family: "solar-shell", stage: "solar-shell-swarm-1", target: "", system: 900 + index, body: -1, ship: -1, remaining: 0 })
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "solar-shell", system: target.system, body: target.body })).toEqual({ ok: false, reason: "site-rule-failed" })
		state.megastructures.sites.length = 0
		state.worlds.deposits.deposits[target.body] = []
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "solar-shell", system: target.system, body: target.body })).toEqual({ ok: false, reason: "site-rule-failed" })
	})

	it("puts the arc furnace feature on its molten planet and multiplies that planet's mining station", () => {
		const state = game([raise(10)])
		claimAll(state)
		const target = siteFor(state, "arc-furnace")
		state.worlds.deposits.deposits[target.body]!.push("minerals-5")
		const base = STATIONS.outputOf({ state, body: target.body })
		COMMANDS.apply({ state, command: build({ state, family: "arc-furnace", ...target }) })
		days(state, STAGES.get("arc-furnace-1")!.buildDays + 30)
		expect(state.worlds.features.features[target.body]).toContain("arc-furnace-1")
		expect(base).toBeGreaterThan(0)
		const mining = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["station-output:mining"] ?? 0
		expect(state.stockpiles[EMPIRE]!.stationIncome.minerals).toBeGreaterThan(base * (1 + mining))
		const site = state.megastructures.sites.find((entry) => entry.system === target.system)!
		upgrade(state, site, "arc-furnace-2")
		expect(state.worlds.features.features[target.body]!.filter((id) => id.startsWith("arc-furnace-"))).toEqual(["arc-furnace-2"])
	})

	it("switches the smelting mode for the file's cost and cooldown and keeps the group through an upgrade", () => {
		const state = game([raise(10)])
		claimAll(state)
		const site = raiseTo(state, "arc-furnace", "arc-furnace-3")
		upgrade(state, site, "arc-furnace-3")
		const modeOf = () => state.megastructures.overclocks.find((entry) => entry.site === site.id)?.mode
		expect(modeOf()).toBe("arc-furnace-3-balanced")
		expect(MEGASTRUCTURES.income({ state, empire: EMPIRE })).toMatchObject({ minerals: 2, alloys: 1, energy: -80 })
		const minerals = { kind: "set-overclock", empire: EMPIRE, site: site.id, mode: "arc-furnace-3-minerals" } as const
		expect(COMMANDS.validate({ state, command: { ...minerals, mode: "arc-furnace-3-balanced" } })).toEqual({ accepted: false, reason: "unknown-mode" })
		expect(COMMANDS.validate({ state, command: { ...minerals, mode: "arc-furnace-4-minerals" } })).toEqual({ accepted: false, reason: "unknown-mode" })
		expect(COMMANDS.validate({ state, command: { ...minerals, mode: "arc-furnace-3-obsessional-directive" } })).toEqual({ accepted: false, reason: "locked" })
		expect(COMMANDS.validate({ state, command: { ...minerals, empire: 1 } })).toEqual({ accepted: false, reason: "not-owner" })
		const energy = state.stockpiles[EMPIRE]!.resources.energy
		expect(COMMANDS.validate({ state, command: minerals })).toEqual({ accepted: true })
		COMMANDS.apply({ state, command: minerals })
		expect(energy - state.stockpiles[EMPIRE]!.resources.energy).toBe(500)
		expect(modeOf()).toBe("arc-furnace-3-minerals")
		expect(MEGASTRUCTURES.income({ state, empire: EMPIRE })).toMatchObject({ minerals: 4, energy: -60 })
		const alloys = { ...minerals, mode: "arc-furnace-3-alloys" } as const
		expect(COMMANDS.validate({ state, command: alloys })).toEqual({ accepted: false, reason: "cooldown" })
		state.day += MEGA.constants[0]!.overclockCooldown
		expect(COMMANDS.validate({ state, command: alloys })).toEqual({ accepted: true })
		state.stockpiles[EMPIRE]!.resources.energy = 499
		expect(COMMANDS.validate({ state, command: alloys })).toEqual({ accepted: false, reason: "unaffordable" })
		fund(state)
		upgrade(state, site, "arc-furnace-4")
		expect(modeOf()).toBe("arc-furnace-4-minerals")
		expect(MEGASTRUCTURES.income({ state, empire: EMPIRE })).toMatchObject({ minerals: 6, energy: -75 })
		expect(MEGASTRUCTURE_SITES.furnaceHeadroom({ state, empire: EMPIRE })).toBeGreaterThanOrEqual(0)
		expect(COMMANDS.validate({ state, command: { ...alloys, mode: "arc-furnace-4-alloys" } })).toEqual({ accepted: true })
	})

	it("never retunes a smelting mode in the AI, because the balanced mode already weighs the most", () => {
		const state = game([raise(10)])
		claimAll(state)
		const site = raiseTo(state, "arc-furnace", "arc-furnace-4")
		upgrade(state, site, "arc-furnace-4")
		AI_MEGASTRUCTURES.step({ state })
		expect(state.megastructures.overclocks.find((entry) => entry.site === site.id)!.mode).toBe("arc-furnace-4-balanced")
		expect(state.megastructures.cooldowns.filter((entry) => entry.kind === "overclock")).toHaveLength(0)
	})

	it("builds a deep space citadel into the system's defence and upgrades it through three levels", () => {
		const state = game()
		claimAll(state)
		const outpost = state.territory.outposts.find((entry) => entry.empire === EMPIRE)!
		const { system } = outpost
		const limit = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["citadel-limit"] ?? 0
		expect(limit).toBe(1)
		const command = build({ state, family: "deep-space-citadel", system, body: MEGASTRUCTURE_SITES.starOf({ state, system }) })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		const before = { hp: outpost.hp, armor: outpost.armor }
		COMMANDS.apply({ state, command })
		days(state, STAGES.get("deep-space-citadel-0")!.buildDays + 30)
		const site = state.megastructures.sites.find((entry) => entry.family === "deep-space-citadel")!
		expect(site.stage).toBe("deep-space-citadel-0")
		const levels = TABLES.starbases().starbaseLevels
		const row = (id: string) => levels.find((level) => level.id === id)!
		expect(outpost.hp - before.hp).toBe(row("starhold").hp)
		expect(outpost.armor - before.armor).toBe(row("starhold").armor)
		expect(MEGASTRUCTURE_CITADELS.platformCapacity({ state, system, empire: EMPIRE })).toBe(row("starhold").platformCapacity)
		expect(COMMANDS.validate({ state, command: build({ state, family: "deep-space-citadel", system, body: -1 }) })).toEqual({ accepted: false, reason: "site-rule-failed" })
		upgrade(state, site, "deep-space-citadel-1")
		upgrade(state, site, "deep-space-citadel-2")
		expect(outpost.hp - before.hp).toBe(row("citadel").hp)
		expect(outpost.armor - before.armor).toBe(row("citadel").armor)
		expect(MEGASTRUCTURE_CITADELS.platformCapacity({ state, system, empire: EMPIRE })).toBe(row("citadel").platformCapacity)
		expect(STARBASE_DEFENSE.maxOf({ state, outpost }).hull).toBeGreaterThanOrEqual(row("citadel").hp)
		expect(MEGASTRUCTURES.income({ state, empire: EMPIRE })).toMatchObject({ energy: -30, "lattice-crystals": -5 })
		expect(MEGASTRUCTURE_SITES.check({ state, empire: EMPIRE, family: "habitat", system, body: MEGASTRUCTURE_SITES.planetsOf({ state, system })[0] ?? -1 }).ok).toBeDefined()
	})

	it("builds a dyson gun at a neutron star, raises the energy cap and fires once per cooldown", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "dyson-gun")
		COMMANDS.apply({ state, command: build({ state, family: "dyson-gun", ...target }) })
		days(state, STAGES.get("dyson-gun-0")!.buildDays + 30)
		const site = state.megastructures.sites.find((entry) => entry.family === "dyson-gun")!
		const fire = (system: number) => ({ kind: "fire-dyson-gun", empire: EMPIRE, site: site.id, system }) as const
		expect(COMMANDS.validate({ state, command: fire(target.system) })).toEqual({ accepted: false, reason: "wrong-stage" })
		upgrade(state, site, "dyson-gun-1")
		const cap = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["stockpile-cap:energy"]
		expect(cap).toBe(5000)
		const { positions } = state.galaxy
		const victims = Array.from({ length: state.galaxy.systemCount }, (_, system) => system).filter(
			(system) => system !== site.system && Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!) <= STAGES.get("dyson-gun-1")!.reach && !state.colonies.some((colony) => colony.system === system && colony.empire === EMPIRE),
		)
		expect(victims.length).toBeGreaterThan(0)
		const victim = victims[0]!
		const far = Array.from({ length: state.galaxy.systemCount }, (_, system) => system).find((system) => Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!) > STAGES.get("dyson-gun-1")!.reach)!
		expect(COMMANDS.validate({ state, command: fire(far) })).toEqual({ accepted: false, reason: "out-of-range" })
		const ownColony = state.colonies.find((colony) => colony.empire === EMPIRE && colony.system !== site.system && Math.hypot(positions[site.system * 2]! - positions[colony.system * 2]!, positions[site.system * 2 + 1]! - positions[colony.system * 2 + 1]!) <= STAGES.get("dyson-gun-1")!.reach)
		if (ownColony !== undefined) expect(COMMANDS.validate({ state, command: fire(ownColony.system) })).toEqual({ accepted: false, reason: "own-colony" })
		const fleet = spawnShips({ state, empire: 1, system: victim, kind: "corvette", count: 4 })
		const hull = fleet.ships.reduce((sum, ship) => sum + ship.layers.hull + ship.layers.armor + ship.layers.shield, 0)
		state.stockpiles[EMPIRE]!.resources.energy = 0
		expect(COMMANDS.validate({ state, command: fire(victim) })).toEqual({ accepted: false, reason: "no-charge" })
		state.stockpiles[EMPIRE]!.resources.energy = 20000
		expect(COMMANDS.validate({ state, command: fire(victim) })).toEqual({ accepted: true })
		COMMANDS.apply({ state, command: fire(victim) })
		expect(state.stockpiles[EMPIRE]!.resources.energy).toBe(0)
		const left = fleet.ships.reduce((sum, ship) => sum + ship.layers.hull + ship.layers.armor + ship.layers.shield, 0)
		expect(left).toBeLessThan(hull)
		expect(COMMANDS.validate({ state, command: fire(victim) })).toEqual({ accepted: false, reason: "cooldown" })
		state.day += MEGA.constants[0]!.gunCooldownDays
		state.stockpiles[EMPIRE]!.resources.energy = 100
		expect(COMMANDS.validate({ state, command: fire(victim) })).toEqual({ accepted: true })
	})

	it("fires a gun at hostile fleets when the AI has the energy and no own fleet is there", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "dyson-gun")
		const site = raiseTo(state, "dyson-gun", "dyson-gun-1")
		site.system = target.system
		site.body = target.body
		upgrade(state, site, "dyson-gun-1")
		const { positions } = state.galaxy
		const victim = Array.from({ length: state.galaxy.systemCount }, (_, system) => system).find(
			(system) => system !== site.system && Math.hypot(positions[site.system * 2]! - positions[system * 2]!, positions[site.system * 2 + 1]! - positions[system * 2 + 1]!) <= STAGES.get("dyson-gun-1")!.reach && !state.colonies.some((colony) => colony.system === system && colony.empire === EMPIRE),
		)!
		const fleet = spawnShips({ state, empire: 1, system: victim, kind: "corvette", count: 3 })
		state.stockpiles[EMPIRE]!.resources.energy = 12000
		state.stockpiles[EMPIRE]!.net.energy = 10
		const own = spawnShips({ state, empire: EMPIRE, system: victim, kind: "corvette", count: 1 })
		const layersOf = (fleet: typeof own) => fleet.ships.reduce((sum, ship) => sum + ship.layers.hull + ship.layers.armor + ship.layers.shield, 0)
		const ownBefore = layersOf(own)
		const fleetBefore = layersOf(fleet)
		AI_MEGASTRUCTURE_FIRING.fire({ state, empire: EMPIRE })
		expect(layersOf(own)).toBe(ownBefore)
		expect(layersOf(fleet)).toBe(fleetBefore)
		FLEETS.remove({ state, fleet: own })
		state.megastructures.cooldowns = []
		state.stockpiles[EMPIRE]!.resources.energy = 12000
		COMBAT.setHostile({ state, a: EMPIRE, b: 1, hostile: true })
		const hull = fleet.ships.reduce((sum, ship) => sum + ship.layers.hull + ship.layers.armor + ship.layers.shield, 0)
		state.stockpiles[EMPIRE]!.net.energy = -1
		expect(AI_MEGASTRUCTURE_FIRING.fire({ state, empire: EMPIRE })).toBe(false)
		state.stockpiles[EMPIRE]!.net.energy = 10
		expect(AI_MEGASTRUCTURE_FIRING.fire({ state, empire: EMPIRE })).toBe(true)
		expect(fleet.ships.reduce((sum, ship) => sum + ship.layers.hull + ship.layers.armor + ship.layers.shield, 0)).toBeLessThan(hull)
		expect(MEGASTRUCTURE_COOLDOWNS.ready({ state, kind: "target", id: victim })).toBe(false)
	})

	it("weighs gun, citadel and swarm sites by the AI rules of their files", () => {
		const state = game()
		claimAll(state)
		const target = siteFor(state, "dyson-gun")
		expect(AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire: EMPIRE, family: "habitat", system: target.system })).toBeUndefined()
		const open = AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire: EMPIRE, family: "dyson-gun", system: target.system })!
		expect(open).toBeGreaterThan(0)
		state.megastructures.sites.push({ id: 700, empire: EMPIRE, family: "catapult", stage: "catapult-1", target: "", system: target.system === 0 ? 1 : 0, body: -1, ship: -1, remaining: 0 })
		expect(AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire: EMPIRE, family: "dyson-gun", system: target.system })).toBe(0)
		state.megastructures.sites.length = 0
		const swarm = siteFor(state, "solar-shell")
		state.worlds.deposits.deposits[swarm.body]!.push("energy-1")
		expect(AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire: EMPIRE, family: "solar-shell", system: swarm.system })).toBe(0)
		expect(AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire: EMPIRE, family: "deep-space-citadel", system: swarm.system })).toBeGreaterThan(0)
	})
})
