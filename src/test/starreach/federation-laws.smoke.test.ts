import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { AI_FEDERATIONS } from "@/model/starreach/ai/federations"
import { COMMANDS } from "@/model/starreach/commands"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { FEDERATION_FLEET } from "@/model/starreach/diplomacy/federations/fleet"
import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import { LAWS } from "@/model/starreach/diplomacy/federations/laws"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PACTS } from "@/model/starreach/diplomacy/federations/pacts"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { FEDERATION_PROPOSALS } from "@/model/starreach/diplomacy/federations/proposals"
import { SUCCESSION } from "@/model/starreach/diplomacy/federations/succession"
import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { calm, federate } from "@/test/starreach/federations-fixture"
import { quietGame, restore, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "federation-laws-1"
const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const OBSERVED: Record<string, unknown> = {}
const YEAR_DAYS = 360
const COOLDOWN_DAYS = 3600
const SUPPORT = 50
const CORVETTE: ShipKind = "corvette"
const DEFAULT_LAWS = {
	centralization: "centralization-minimal",
	"succession-type": "succession-type-rotation",
	"succession-term": "succession-term-years-20",
	"fleet-contribution": "fleet-contribution-none",
	"build-fleets": "federation-build-fleets-everyone",
	"voting-weight": "vote-weight-equal",
	"war-declaration-vote": "declare-war-unanimous-vote",
	"invite-members-vote": "invite-members-unanimous-vote",
	"kick-members-vote": "kick-members-majority-vote",
	"free-migration": "free-migration-no",
	"separate-treaties": "treaties-separate-yes",
	"commercial-pact": "commercial-pact-no",
	"research-pact": "research-pact-no",
	"allow-subjects-to-join": "allow-subjects-to-join-no",
}

function forceWeight({ law, base }: { law: string; base: number }): () => void {
	const row = LAW_RULES.row({ id: law })
	const saved = row.weight
	row.weight = { base, modifiers: [] }
	return () => {
		row.weight = saved
	}
}

function levelTwo({ federation }: { federation: Federation }): void {
	federation.experience = TABLE.types.find((row) => row.id === federation.type)!.levels[0]!.experience!
}

function monthly({ state }: { state: GameState }): void {
	for (const step of FEDERATIONS.registration.monthlySteps) step({ state })
}

function perkHolder({ perk }: { perk: string }): { type: string; experience: number } {
	for (const type of TABLE.types) {
		const level = type.levels.find((row) => row.perks.includes(perk))
		if (level !== undefined) return { type: type.id, experience: type.levels[level.level - 2]?.experience ?? 0 }
	}
	throw new Error(`no type grants ${perk}`)
}

function shipbuilders({ state }: { state: GameState }): [number, number] {
	const found = state.governments.map((_, empire) => empire).filter((empire) => SHIPS.currentDesign({ state, empire, kind: CORVETTE }) >= 0)
	return [found[0]!, found[1]!]
}

function fund({ state, empire }: { state: GameState; empire: number }): void {
	state.stockpiles[empire]!.resources.alloys = 1_000_000
}

function buildCommand({ state, empire, ship = CORVETTE }: { state: GameState; empire: number; ship?: ShipKind }) {
	return { kind: "build-federation-ship", empire, yard: SHIPYARDS.yardOf({ state, empire }), ship } as const
}

describe("federation laws, fleet and perks", () => {
	let base: GameState
	let state: GameState

	beforeAll(() => {
		base = quietGame({ seed: SEED, sources: [] })
		calm({ state: base })
		for (const government of base.governments) government.ethics = ["open"]
	})

	beforeEach(() => {
		state = restore(base)
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
		SUCCESSION.setPowerRule({ rule: ({ state: game, empire }) => 1 + game.relations.strength[empire]! })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/federation-laws-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("extracts every non-ideology law and creates a federation with the default laws, their enact cohesion and the 20 year term", () => {
		expect(TABLE.laws.length).toBe(67)
		const federation = federate({ state, members: [0, 1], type: "standard" })
		expect(federation.laws).toEqual(DEFAULT_LAWS)
		const expected = Object.values(DEFAULT_LAWS).reduce((sum, id) => sum + LAW_RULES.row({ id }).enact.filter((effect) => effect.kind === "cohesion").reduce((total, effect) => total + effect.value, 0), 0)
		expect(federation.cohesion).toBe(expected)
		expect(federation.cooldowns).toEqual({})
		expect(LAW_RULES.flagged({ federation, flag: "enable_federation_cooldowns", day: state.day })).toBe(true)
		expect(federation.rules["succession-term"]).toBe("years-20")
		expect(LAW_RULES.cohesionGrowth({ federation })).toBe(-0.5)
		OBSERVED.defaults = { cohesion: federation.cohesion, growth: LAW_RULES.cohesionGrowth({ federation }) }
	})

	it("adds each held law's cohesion_growth to the monthly cohesion", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		const before = COHESION.growth({ state, federation })
		LAWS.enact({ state, federation, law: "centralization-low" })
		LAWS.enact({ state, federation, law: "fleet-contribution-low" })
		expect(COHESION.growth({ state, federation })).toBeCloseTo(before + LAW_RULES.row({ id: "centralization-low" }).cohesionGrowth + LAW_RULES.row({ id: "fleet-contribution-low" }).cohesionGrowth, 10)
	})

	it("gates a law behind the federation level, the centralization it requires and the category cooldown", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		expect(LAWS.rejection({ state, federation, law: "centralization-low", proposer: 0 })).toBe("law-not-available")
		expect(LAWS.rejection({ state, federation, law: "fleet-contribution-low", proposer: 0 })).toBe("law-not-available")
		expect(LAWS.rejection({ state, federation, law: "centralization-minimal", proposer: 0 })).toBe("law-held")
		levelTwo({ federation })
		expect(LAWS.rejection({ state, federation, law: "centralization-low", proposer: 0 })).toBeNull()
		LAWS.enact({ state, federation, law: "centralization-low" })
		expect(federation.cooldowns.centralization).toBe(state.day + COOLDOWN_DAYS)
		expect(LAWS.rejection({ state, federation, law: "centralization-minimal", proposer: 0 })).toBe("law-not-available")
		expect(LAWS.rejection({ state, federation, law: "fleet-contribution-low", proposer: 0 })).toBeNull()
		state.day += COOLDOWN_DAYS
		expect(LAWS.rejection({ state, federation, law: "centralization-minimal", proposer: 0 })).toBeNull()
	})

	it("passes a proposal on a majority of the voting weight and charges cohesion and a 180 day resubmit delay when it fails, half with the perk", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		levelTwo({ federation })
		const law = "centralization-low"
		const propose = (empire: number) => COMMANDS.apply({ state, command: { kind: "propose-federation-law", empire, law } })
		const restoreWeight = forceWeight({ law, base: -1000 })
		federation.cohesion = 0
		const before = federation.cohesion
		expect(propose(0)).toEqual({ accepted: true })
		expect(LAW_RULES.has({ federation, law })).toBe(false)
		expect(federation.cohesion).toBe(before + CONSTANTS.failedVote)
		expect(federation.blocked[law]).toBe(state.day + CONSTANTS.federationVoteResubmitDelay)
		expect(COMMANDS.validate({ state, command: { kind: "propose-federation-law", empire: 0, law } })).toEqual({ accepted: false, reason: "law-blocked" })
		state.day += CONSTANTS.federationVoteResubmitDelay
		federation.experience = 9600
		federation.type = "standard"
		const half = perkHolder({ perk: "cohesion-failed-vote-1" })
		federation.type = half.type
		federation.experience = Math.max(federation.experience, half.experience + 1)
		const reduced = federation.cohesion
		expect(propose(0)).toEqual({ accepted: true })
		expect(federation.cohesion).toBe(reduced + CONSTANTS.failedVoteHalfPrice)
		restoreWeight()
		federation.blocked = {}
		federation.type = "standard"
		const restoreHigh = forceWeight({ law, base: 1000 })
		expect(propose(1)).toEqual({ accepted: true })
		restoreHigh()
		expect(LAW_RULES.has({ federation, law })).toBe(true)
		expect(federation.cooldowns.centralization).toBe(state.day + COOLDOWN_DAYS)
		OBSERVED.vote = { failed: CONSTANTS.failedVote, half: CONSTANTS.failedVoteHalfPrice, threshold: SUPPORT }
	})

	it("lets the AI propose the law whose weight is highest above the propose threshold and enact it by vote", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		levelTwo({ federation })
		const restoreWeight = forceWeight({ law: "centralization-low", base: 10_000 })
		expect(FEDERATION_PROPOSALS.bestLaw({ state, federation, empire: 0 })).toBe("centralization-low")
		AI_FEDERATIONS.step({ state })
		restoreWeight()
		expect(LAW_RULES.has({ federation, law: "centralization-low" })).toBe(true)
	})

	it("takes federation fleet capacity from the contribution law, deducts it from the members' naval capacity and keeps federation ships out of upkeep and naval use", () => {
		const [first, second] = shipbuilders({ state })
		const federation = federate({ state, members: [first, second], type: "standard" })
		LAWS.enact({ state, federation, law: "centralization-high" })
		LAWS.enact({ state, federation, law: "fleet-contribution-high" })
		const raw = [first, second].map((empire) => NAVAL.rawCap({ state, empire }))
		const factor = LAW_RULES.fleetFactor({ federation })
		expect(factor).toBe(0.3)
		;[first, second].forEach((empire, index) => expect(NAVAL.cap({ state, empire })).toBeCloseTo(raw[index]! * (1 - factor), 9))
		const capacity = FEDERATION_FLEET.capacity({ state, federation })
		expect(capacity).toBeCloseTo(Math.min(LAW_RULES.fleetCap({ federation }), factor * (raw[0]! + raw[1]!)), 9)
		fund({ state, empire: second })
		const used = NAVAL.used({ state, empire: second })
		const upkeep = { ...state.stockpiles[second]!.shipUpkeep }
		const size = state.designs[second]!.designs[SHIPS.currentDesign({ state, empire: second, kind: CORVETTE })]!.stats.navalSize
		let queued = 0
		while (COMMANDS.validate({ state, command: buildCommand({ state, empire: second }) }).accepted && queued < 5) {
			COMMANDS.apply({ state, command: buildCommand({ state, empire: second }) })
			queued += 1
		}
		expect(queued).toBeGreaterThan(0)
		expect(FEDERATION_FLEET.queuedSize({ state, federation })).toBe(queued * size)
		expect(queued * size).toBeLessThanOrEqual(FEDERATION_FLEET.capacity({ state, federation }))
		if (queued < 5) expect(COMMANDS.validate({ state, command: buildCommand({ state, empire: second }) })).toEqual({ accepted: false, reason: "no-federation-capacity" })
		for (let day = 0; day < 400; day++) SHIPYARDS.day({ state })
		expect(FEDERATION_FLEET.fleetSize({ state, federation })).toBe(queued * size)
		expect(NAVAL.used({ state, empire: second })).toBe(used)
		SHIPS.refreshUpkeep({ state, empire: second })
		expect(state.stockpiles[second]!.shipUpkeep).toEqual(upkeep)
		const fleet = state.fleets.fleets.find((candidate) => candidate.empire === second && candidate.ships.some((ship) => ship.federation === federation.id))!
		expect(FLEET_SHARE.controls({ state, empire: first, fleet })).toBe(true)
		const outsider = state.governments.findIndex((_, empire) => empire !== first && empire !== second)
		expect(COMMANDS.validate({ state, command: { kind: "move-fleet", empire: first, fleet: fleet.id, stops: [fleet.system] } }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { kind: "move-fleet", empire: outsider, fleet: fleet.id, stops: [fleet.system] } })).toEqual({ accepted: false, reason: "not-owner" })
		COMMANDS.apply({ state, command: { kind: "leave-federation", empire: second } })
		expect(fleet.ships.every((ship) => ship.federation === SHIPS.NO_FEDERATION)).toBe(true)
		OBSERVED.fleet = { capacity, queued, size, raw }
	})

	it("limits building to the president under the only-leader law and lets the president keep their own naval capacity with the perk", () => {
		const [first, second] = shipbuilders({ state })
		const federation = federate({ state, members: [first, second], type: "standard" })
		LAWS.enact({ state, federation, law: "fleet-contribution-low" })
		LAWS.enact({ state, federation, law: "federation-build-fleets-only-leader" })
		fund({ state, empire: 0 })
		fund({ state, empire: second })
		expect(COMMANDS.validate({ state, command: buildCommand({ state, empire: second }) })).toEqual({ accepted: false, reason: "no-build-right" })
		expect(FEDERATION_FLEET.mayBuild({ state, federation, empire: first })).toBe(true)
		const keeper = perkHolder({ perk: "president-keep-navy-1" })
		federation.type = keeper.type
		federation.experience = keeper.experience + 1
		expect(FEDERATION_PERKS.federationValue({ federation, key: "keeps-navy" })).toBe(1)
		expect(NAVAL.cap({ state, empire: first })).toBeCloseTo(NAVAL.rawCap({ state, empire: first }), 9)
		expect(NAVAL.cap({ state, empire: second })).toBeCloseTo(NAVAL.rawCap({ state, empire: second }) * (1 - LAW_RULES.fleetFactor({ federation })), 9)
	})

	it("grants free commercial and research pacts from the laws and the type passives, and raises research speed with the sharing perks", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		expect(FEDERATION_PACTS.free({ state, a: 0, b: 1, kind: "commercial" })).toBe(false)
		LAWS.enact({ state, federation, law: "centralization-high" })
		LAWS.enact({ state, federation, law: "commercial-pact-yes" })
		LAWS.enact({ state, federation, law: "research-pact-yes" })
		expect(FEDERATION_PACTS.free({ state, a: 0, b: 1, kind: "commercial" })).toBe(true)
		expect(FEDERATION_PACTS.partners({ state, empire: 0, kind: "research" })).toEqual([1])
		const research = state.federations.list[0]!
		research.type = "research"
		research.experience = 0
		expect(FEDERATION_PACTS.sharing({ state, empire: 0, partner: 1 })).toBeCloseTo(0.25, 10)
		const trade = federate({ state: restore(base), members: [2, 3], type: "trade" })
		expect(trade.type).toBe("trade")
		const fresh = restore(base)
		const tradeFederation = federate({ state: fresh, members: [2, 3], type: "trade" })
		expect(FEDERATION_PACTS.free({ state: fresh, a: 2, b: 3, kind: "commercial" })).toBe(true)
		expect(FEDERATION_PACTS.free({ state: fresh, a: 2, b: 3, kind: "waystation" })).toBe(true)
		expect(FEDERATION_PACTS.free({ state: fresh, a: 2, b: 3, kind: "research" })).toBe(false)
		expect(tradeFederation.members).toEqual([2, 3])
	})

	it("elects by the succession laws: a random other member, the strongest by the power law, and on a 25% overtake under status change", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		SUCCESSION.setPowerRule({ rule: ({ empire }) => (empire === 2 ? 10 : 1) })
		LAWS.enact({ state, federation, law: "succession-term-years-10" })
		expect(federation.rules["succession-term"]).toBe("years-10")
		state.day += 10 * YEAR_DAYS - 1
		monthly({ state })
		expect(federation.president).toBe(0)
		state.day += 1
		monthly({ state })
		expect(federation.president).not.toBe(0)
		LAWS.enact({ state, federation, law: "succession-type-random" })
		const before = federation.president
		federation.presidentSince = state.day - 10 * YEAR_DAYS
		monthly({ state })
		expect(federation.president).not.toBe(before)
		LAWS.enact({ state, federation, law: "centralization-high" })
		LAWS.enact({ state, federation, law: "succession-type-strongest" })
		LAWS.enact({ state, federation, law: "succession-power-diplomatic-weight" })
		federation.presidentSince = state.day - 10 * YEAR_DAYS
		monthly({ state })
		expect(federation.president).toBe(2)
		LAWS.enact({ state, federation, law: "succession-term-status-change" })
		SUCCESSION.setPowerRule({ rule: ({ empire }) => (empire === 1 ? 100 : 10) })
		monthly({ state })
		expect(federation.president).toBe(1)
		SUCCESSION.setPowerRule({ rule: ({ empire }) => (empire === 1 ? 10 : empire === 2 ? 11 : 1) })
		monthly({ state })
		expect(federation.president).toBe(1)
	})

	it("takes invite and kick votes from the laws: only the president under a president vote", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		LAWS.enact({ state, federation, law: "centralization-very-high" })
		LAWS.enact({ state, federation, law: "kick-members-president-vote" })
		expect(federation.rules["vote:kick"]).toBe("leader")
		expect(COMMANDS.validate({ state, command: { kind: "kick-from-federation", empire: 1, partner: 2 } })).toEqual({ accepted: false, reason: "vote-failed" })
		expect(COMMANDS.validate({ state, command: { kind: "kick-from-federation", empire: 0, partner: 2 } })).toEqual({ accepted: true })
	})

	it("speeds federation ships in member space and pays the president unity from the fleet size perk", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		const speed = perkHolder({ perk: "federation-fleet-speed-1" })
		federation.type = speed.type
		federation.experience = speed.experience + 1
		const fleet = spawnShips({ state, empire: 1, system: state.galaxy.homes[1]!, kind: CORVETTE, count: 2 })
		for (const ship of fleet.ships) ship.federation = federation.id
		expect(FLEET_SHARE.territorySpeed({ state, ship: fleet.ships[0]!, system: state.galaxy.homes[1]! })).toBeCloseTo(0.1, 10)
		const outside = state.galaxy.homes[2]!
		expect(FLEET_SHARE.territorySpeed({ state, ship: fleet.ships[0]!, system: outside })).toBe(0)
		const unity = perkHolder({ perk: "federation-fleet-unity-1" })
		federation.type = unity.type
		federation.experience = unity.experience + 1
		const stock = state.stockpiles[federation.president]!.resources
		const before = stock.unity
		FEDERATION_FLEET.month({ state })
		expect(stock.unity - before).toBeCloseTo(FEDERATION_PERKS.federationValue({ federation, key: "leader-fleet-unity" }) * FEDERATION_FLEET.fleetSize({ state, federation }), 9)
		expect(FEDERATIONS.of({ state, empire: 1 })).toBe(federation)
	})
})
