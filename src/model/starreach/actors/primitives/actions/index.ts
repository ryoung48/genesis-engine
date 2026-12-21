import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { NATIVE_AWARENESS } from "@/model/starreach/actors/primitives/awareness"
import type { BattleParams, BattleResult, CompleteParams, NativeOf } from "@/model/starreach/actors/primitives/actions/types"
import { NATIVE_EMPIRE } from "@/model/starreach/actors/primitives/empire"
import { NATIVE_INTERFERENCE } from "@/model/starreach/actors/primitives/interference"
import type { InterferenceLevel, NativeParams, NativeResult, StateRef } from "@/model/starreach/actors/primitives/types"
import type { Primitive } from "@/model/starreach/actors/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { FLEETS } from "@/model/starreach/fleets"
import { RESEARCH } from "@/model/starreach/research"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"
import { STATIONS } from "@/model/starreach/territory/stations"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const MISSIONS = new Map(NATIVES.missions.map((row) => [row.id, row]))
const ARMY_STATS = new Map(NATIVES.armies.map((row) => [row.id, row]))
const ARMY_CONSTANTS = TABLES.armies().constants[0]
const UPLIFT_TECH = "epigenetic-triggers"
const INSIGHT_TIER = 2
const INSIGHT_REWARD = 100
const PASSIVE_INSIGHT = 0.5
const OTHER_INSIGHT = 1
const LEVEL_RANK: Record<InterferenceLevel, number> = { "not-allowed": 0, subtle: 1, active: 2, aggressive: 3 }
const MISSION_MIN_INTERFERENCE: Record<string, InterferenceLevel> = { "passive-observation": "not-allowed", "specimen-collection": "active", "no-observation": "not-allowed" }
const INTEGRATE_MIN_INTERFERENCE: InterferenceLevel = "active"
const INVADE_MIN_INTERFERENCE: InterferenceLevel = "aggressive"

function nativeOf({ state, primitive }: NativeOf): Primitive | undefined {
	return state.actors.primitives[primitive]
}

function reject(reason: Extract<NativeResult, { accepted: false }>["reason"]): NativeResult {
	return { accepted: false, reason }
}

function postOf({ native, empire }: { native: Primitive; empire: number }) {
	return native.posts.find((post) => post.empire === empire)
}

function interferes({ state, empire, level }: { state: StateRef["state"]; empire: number; level: InterferenceLevel }): boolean {
	return LEVEL_RANK[NATIVE_INTERFERENCE.of({ state, empire })] >= LEVEL_RANK[level]
}

function common({ state, command }: NativeParams): NativeResult | Primitive {
	if (state.stockpiles[command.empire] === undefined) return reject("invalid-empire")
	const native = nativeOf({ state, primitive: command.primitive })
	if (native === undefined) return reject("unknown-native")
	if (native.status !== "native") return reject("native-gone")
	return native
}

function validateObserve({ state, command }: NativeParams & { command: Extract<NativeParams["command"], { kind: "build-observation-post" }> }): NativeResult {
	const native = common({ state, command })
	if ("accepted" in native) return native
	if (native.kind !== "pre-ftl") return reject("not-pre-ftl")
	const checked = PROJECTS.checkShip({ state, empire: command.empire, ship: command.ship, role: "construction" })
	if (checked.accepted === false) return reject(checked.reason === "ship-busy" ? "ship-busy" : "unknown-ship")
	if (state.galaxy.systemOwner[native.system] !== command.empire) return reject("not-owned-system")
	if (postOf({ native, empire: command.empire }) !== undefined || PROJECTS.targeted({ state, kind: "observation", target: native.body })) return reject("post-exists")
	const mission = MISSIONS.get(command.mission)
	if (mission === undefined) return reject("wrong-mission")
	if (!interferes({ state, empire: command.empire, level: MISSION_MIN_INTERFERENCE[mission.id]! })) return reject("interference-too-low")
	if (native.awareness >= C.awarenessMax && mission.id === "specimen-collection") return reject("wrong-mission")
	if (!PROJECTS.reachable({ state, ship: command.ship, system: native.system })) return reject("unreachable")
	if (!PROJECTS.affordable({ state, empire: command.empire, cost: STATIONS.STATION_COST })) return reject("unaffordable")
	return { accepted: true }
}

function validateUplift({ state, command }: NativeParams): NativeResult {
	const native = common({ state, command })
	if ("accepted" in native) return native
	if (native.kind !== "pre-sapient") return reject("not-pre-sapient")
	if (state.galaxy.systemOwner[native.system] !== command.empire) return reject("not-owned-system")
	if (!state.techs[command.empire]!.includes(UPLIFT_TECH)) return reject("missing-tech")
	if (state.research[command.empire]!.areas.society.progress < 0) return reject("unaffordable-research")
	return { accepted: true }
}

function validateIntegrate({ state, command }: NativeParams): NativeResult {
	const native = common({ state, command })
	if ("accepted" in native) return native
	if (native.kind !== "pre-ftl") return reject("not-pre-ftl")
	if (native.age !== NATIVES.ages.length - 1) return reject("not-early-space")
	if (postOf({ native, empire: command.empire }) === undefined) return reject("no-post")
	if (state.galaxy.systemOwner[native.system] !== command.empire) return reject("not-owned-system")
	if (!interferes({ state, empire: command.empire, level: INTEGRATE_MIN_INTERFERENCE })) return reject("interference-too-low")
	return { accepted: true }
}

function validateEnlighten({ state, command }: NativeParams): NativeResult {
	const native = common({ state, command })
	if ("accepted" in native) return native
	if (native.kind !== "pre-ftl") return reject("not-pre-ftl")
	if (postOf({ native, empire: command.empire }) === undefined) return reject("no-post")
	if (native.awareness < C.awarenessMax) return reject("not-aware")
	if (native.enlightened >= 0) return reject("already-enlightened")
	if (!interferes({ state, empire: command.empire, level: "subtle" })) return reject("interference-too-low")
	return { accepted: true }
}

function validateInvade({ state, command }: NativeParams & { command: Extract<NativeParams["command"], { kind: "invade-primitive" }> }): NativeResult {
	const native = common({ state, command })
	if ("accepted" in native) return native
	if (native.kind !== "pre-ftl") return reject("not-pre-ftl")
	const fleet = FLEETS.find({ state, id: command.fleet })
	if (fleet === undefined) return reject("unknown-fleet")
	if (fleet.empire !== command.empire) return reject("not-owner")
	if (fleet.role !== "transport") return reject("not-transport")
	if (fleet.system !== native.system || fleet.travelLeft > 0 || fleet.route.length > 0) return reject("wrong-system")
	if (ARMIES.carried({ state, fleet: fleet.id }).length === 0) return reject("no-armies")
	if (!interferes({ state, empire: command.empire, level: INVADE_MIN_INTERFERENCE })) return reject("interference-too-low")
	return { accepted: true }
}

function validate({ state, command }: NativeParams): NativeResult {
	switch (command.kind) {
		case "build-observation-post":
			return validateObserve({ state, command })
		case "uplift-primitive":
			return validateUplift({ state, command })
		case "integrate-primitive":
			return validateIntegrate({ state, command })
		case "enlighten-primitive":
			return validateEnlighten({ state, command })
		case "invade-primitive":
			return validateInvade({ state, command })
	}
}

function defense({ native }: { native: Primitive }): number {
	const { army: kind, armies } = NATIVES.ages[native.age]!
	if (kind === "" || native.disarmed) return 0
	const stats = ARMY_STATS.get(kind)!
	const meanDamage = (ARMY_CONSTANTS.baseDamageMin + ARMY_CONSTANTS.baseDamageMax) / 2
	return armies * ARMY_CONSTANTS.baseHealth * stats.health * meanDamage * stats.damage
}

function attack({ state, empire, fleet }: Pick<BattleParams, "state" | "empire" | "fleet">): number {
	const cache = new Map()
	return ARMIES.carried({ state, fleet }).reduce((total, army) => {
		const mods = ROSTER.mods({ state, empire, cache })
		return total + ROSTER.maxHealth({ kind: army.kind, mods }) * ROSTER.meanDamage({ kind: army.kind, mods })
	}, 0)
}

function battle({ state, native, empire, fleet }: BattleParams): BattleResult {
	const carried = ARMIES.carried({ state, fleet })
	const offense = attack({ state, empire, fleet })
	const defended = defense({ native })
	const won = offense >= defended
	const lossShare = offense === 0 ? 1 : Math.min(1, defended / offense)
	const lost = won ? Math.ceil(carried.length * lossShare) : carried.length
	ROSTER.destroy({ state, armies: carried.slice(0, lost) })
	return { won, lossShare }
}

function sourOpinions({ state, empire }: { state: StateRef["state"]; empire: number }): void {
	for (let holder = 0; holder < state.stockpiles.length; holder++) {
		if (holder === empire || state.actors.records.some((record) => record.empire === holder) || !RELATIONS.hasContact({ state, a: holder, b: empire })) continue
		OPINION.add({ state, holder, target: empire, modifier: "primitive-violation" })
	}
}

function invade({ state, command }: NativeParams & { command: Extract<NativeParams["command"], { kind: "invade-primitive" }> }): void {
	const native = nativeOf({ state, primitive: command.primitive })!
	NATIVE_AWARENESS.set({ native })
	const result = battle({ state, native, empire: command.empire, fleet: command.fleet })
	if (!result.won) return
	NATIVE_EMPIRE.embed({ state, native, empire: command.empire, status: "invaded", share: 1 - C.nativeLossShare })
	sourOpinions({ state, empire: command.empire })
}

function uplift({ state, command }: NativeParams): void {
	const native = nativeOf({ state, primitive: command.primitive })!
	state.research[command.empire]!.areas.society.progress -= C.upliftCost
	const influence = state.stockpiles[command.empire]!.resources
	influence.influence = Math.min(RESOURCE_STOCK.INFLUENCE_CAP, influence.influence + C.upliftInfluence)
	NATIVE_EMPIRE.embed({ state, native, empire: command.empire, status: "uplifted", share: 1 })
}

function apply({ state, command }: NativeParams): void {
	const native = nativeOf({ state, primitive: command.primitive })!
	switch (command.kind) {
		case "build-observation-post":
			PROJECTS.charge({ state, empire: command.empire, cost: STATIONS.STATION_COST })
			PROJECTS.start({ state, project: { kind: "observation", empire: command.empire, ship: command.ship, system: native.system, body: native.body, remaining: STATIONS.STATION_BUILD_DAYS, detail: command.mission } })
			return
		case "uplift-primitive":
			return uplift({ state, command })
		case "integrate-primitive":
			return NATIVE_EMPIRE.embed({ state, native, empire: command.empire, status: "integrated", share: 1 })
		case "enlighten-primitive":
			native.enlightened = command.empire
			return
		case "invade-primitive":
			return invade({ state, command })
	}
}

function complete({ state, project }: CompleteParams): void {
	const native = state.actors.primitives.find((entry) => entry.body === project.body)
	if (native === undefined || native.status !== "native") return
	native.posts.push({ empire: project.empire, mission: project.detail ?? "passive-observation", months: 0, insight: 0 })
	NATIVE_AWARENESS.gain({ state, native, amount: NATIVE_AWARENESS.amountOf({ id: "awareness.115" }) })
}

function insightTech({ state, empire }: { state: StateRef["state"]; empire: number }): string | undefined {
	const held = new Set(state.techs[empire]!)
	const options = TABLES.technology().techs.filter(
		(tech) => tech.tier === INSIGHT_TIER && !tech.rare && !tech.dangerous && !held.has(tech.id) && !(tech.id in state.research[empire]!.banked) && tech.prerequisites.every((id) => held.has(id)),
	)
	return options.length === 0 ? undefined : STATE.rng({ state }).choice(options).id
}

function observe({ state, native }: { state: StateRef["state"]; native: Primitive }): void {
	for (const post of native.posts) {
		post.months += 1
		const mission = MISSIONS.get(post.mission)!
		const stock = state.stockpiles[post.empire]!.resources
		stock.energy -= C.stationUpkeepEnergy
		if (mission.societyResearch > 0) stock.society += mission.societyResearch * C.spyNetworkBase
		if (native.awareness >= C.awarenessMax) continue
		post.insight += post.mission === "passive-observation" ? PASSIVE_INSIGHT : OTHER_INSIGHT
		if (post.insight < INSIGHT_REWARD) continue
		post.insight -= INSIGHT_REWARD
		const tech = insightTech({ state, empire: post.empire })
		if (tech !== undefined) RESEARCH.bank({ state, empire: post.empire, tech, fraction: 1 })
	}
}

function month({ state }: StateRef): void {
	for (const native of state.actors.primitives) if (native.status === "native" && native.kind === "pre-ftl") observe({ state, native })
}

export const NATIVE_ACTIONS = { validate, apply, complete, month, defense, attack }
