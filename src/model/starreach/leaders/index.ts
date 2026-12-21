import { RNG } from "@/model/shared/random/rng"
import { COMBAT } from "@/model/starreach/combat"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { FLEETS } from "@/model/starreach/fleets"
import { LEADER_EFFECTS } from "@/model/starreach/leaders/effects"
import { NEGATIVES } from "@/model/starreach/leaders/negatives"
import { LEGENDS } from "@/model/starreach/paragons/legends" // M42
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { SUCCESSION } from "@/model/starreach/leaders/succession"
import type {
	ClassCountParams,
	DayParams,
	EmpireGainParams,
	EmpireRef,
	EmpireLeaders,
	AwardParams,
	CouncilorXpParams,
	FinishBattleParams,
	GrantParams,
	HireParams,
	Leader,
	KillsParams,
	LeaderParams,
	LeaderResult,
	MonthlyBaseParams,
	MonthlyGainParams,
	RecruitCostParams,
	RecruitRewardParams,
	TargetKeyParams,
	SeedEmpireParams,
	TargetParams,
} from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { MUTATION } from "@/model/starreach/mutation"
import { COUNCIL_NODES } from "@/model/starreach/politics/council/nodes"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.leaderClasses().constants[0]
const CLASS_ROWS = new Map(TABLES.leaderClasses().classes.map((row) => [row.id, row]))
const MONTHS_PER_YEAR = 12

function emptyLeaders(): EmpireLeaders {
	return { nextId: 0, roster: [], pools: { commander: [], official: [], scientist: [] }, poolRefreshDay: 0 }
}

function counted({ state, empire, class: leaderClass }: ClassCountParams): number {
	return state.leaders[empire]!.roster.filter((leader) => leader.class === leaderClass && !leader.isRuler && !leader.isHeir && !leader.isNode && !LEGENDS.legendary({ state, empire, leader: leader.id })).length // M42
}

function capOf({ state, empire, class: leaderClass }: ClassCountParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return CLASS_ROWS.get(leaderClass)!.capacity + (mods[`leader-cap:${leaderClass}`] ?? 0)
}

function overCapacityXpMult({ state, empire, class: leaderClass }: ClassCountParams): number {
	const over = Math.max(0, counted({ state, empire, class: leaderClass }) - capOf({ state, empire, class: leaderClass }))
	return CONSTANTS.leaderCapacityXpScale ** over
}

function empireMods({ state, empire }: EmpireRef): ModifierSet {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })
}

function refreshUpkeep({ state, empire }: EmpireRef): void {
	const upkeep = RESOURCE_STOCK.zero()
	const mods = empireMods({ state, empire })
	const base = mods["leader-upkeep"] ?? 0
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
	for (const leader of state.leaders[empire]!.roster) {
		if (leader.isHeir || (gestalt && leader.council !== "")) continue
		const self = LEADER_EFFECTS.selfMods({ state, empire, leader })
		const classMult = leader.class === "commander" ? (mods["leader-upkeep:commander"] ?? 0) : 0
		upkeep.unity += CONSTANTS.leaderUpkeepPerLevel * leader.level * Math.max(0, 1 + base + (self["leader-upkeep"] ?? 0) + classMult)
		for (const resource of RESOURCE_STOCK.RESOURCES) upkeep[resource] += self[`leader-resource:${resource}`] ?? 0
	}
	state.stockpiles[empire]!.leaderUpkeep = upkeep
}

function recruitCost({ state, empire, candidate }: RecruitCostParams): number {
	const own = LEADER_EFFECTS.selfMods({ state, empire, leader: { ...candidate, level: 1, assignment: { kind: "none" }, council: "", isRuler: false, isHeir: false } })["leader-cost"] ?? 0
	return PROGRESSION.cost({ level: 1 }) * Math.max(0, 1 + (empireMods({ state, empire })["leader-cost"] ?? 0) + own)
}

function targetKey({ target }: TargetKeyParams): string {
	return target.kind === "none" ? "none" : `${target.kind}:${target.id}`
}

function targetExists({ state, empire, target }: TargetParams): boolean {
	switch (target.kind) {
		case "fleet": {
			const fleet = FLEETS.find({ state, id: target.id })
			return fleet !== undefined && fleet.empire === empire && (fleet.role === "military" || fleet.role === "survey")
		}
		case "sector":
			return state.sectors.list.some((sector) => sector.id === target.id && sector.empire === empire)
		default:
			return true
	}
}

function validate({ state, command }: LeaderParams): LeaderResult {
	const leaders = state.leaders[command.empire]
	if (leaders === undefined) return { accepted: false, reason: "invalid-empire" }
	if (command.kind === "recruit-leader") {
		const candidate = leaders.pools[command.class]?.[command.candidateIndex]
		if (candidate === undefined) return { accepted: false, reason: "bad-candidate" }
		if (state.stockpiles[command.empire]!.resources.unity < recruitCost({ state, empire: command.empire, candidate })) return { accepted: false, reason: "no-unity" }
		return { accepted: true }
	}
	const leader = leaders.roster.find((entry) => entry.id === command.leader)
	if (leader === undefined) return { accepted: false, reason: "unknown-leader" }
	if (command.kind === "choose-leader-trait") {
		return leader.offer.includes(command.trait) ? { accepted: true } : { accepted: false, reason: "no-offer" }
	}
	if (leader.isRuler || leader.isHeir || leader.isNode) return { accepted: false, reason: "ruler-locked" }
	if (command.kind === "dismiss-leader") return { accepted: true }
	const { target } = command
	if (target.kind === "none") return { accepted: true }
	if (target.kind === "fleet") {
		const role = FLEETS.find({state,id:target.id})?.role
		if (role && leader.class !== (role === "survey" ? "scientist" : "commander")) return {accepted:false,reason:"wrong-target"}
	} else if (!CLASS_ROWS.get(leader.class)!.assignments.includes(target.kind)) return { accepted: false, reason: "wrong-target" }
	if (!targetExists({ state, empire: command.empire, target })) return { accepted: false, reason: "missing-target" }
	const key = targetKey({ target })
	if (leaders.roster.some((entry) => entry.id !== leader.id && targetKey({ target: entry.assignment }) === key)) {
		return { accepted: false, reason: "target-taken" }
	}
	return { accepted: true }
}

function councilorXp({ mods, position }: CouncilorXpParams): number {
	const keyed = mods as Record<string, number | undefined>
	return (keyed["councilor-xp"] ?? 0) + (keyed[`councilor-xp:${position}`] ?? 0)
}

function grant({ state, empire, leader, amount, scale }: GrantParams): void {
	const mods = empireMods({ state, empire })
	const bonus = (mods["leader-xp"] ?? 0) + (leader.isRuler ? (mods["ruler-xp"] ?? 0) : 0) + (leader.class === "scientist" ? (mods["leader-xp:scientist"] ?? 0) : 0)
	const own = LEADER_EFFECTS.selfMods({ state, empire, leader })["leader-xp"] ?? 0
	const councilor = leader.council === "" ? 0 : councilorXp({ mods, position: leader.council })
	const level = leader.level
	PROGRESSION.award({ state, empire, leader, amount: amount * Math.max(0, 1 + bonus + own + councilor) * scale, choices: PROGRESSION.choices({ state, empire }), rng: STATE.rng({ state }) })
	if (leader.level !== level) MODIFIERS.invalidate()
}

function finishBattle({ state, empire, leader }: FinishBattleParams): void {
	if (!leader.engaged) return
	const base = CONSTANTS.leaderAdmiralFleetCombatBaseExperience
	grant({ state, empire, leader, amount: base + CONSTANTS.leaderAdmiralFleetCombatExperienceScale * leader.battleKills, scale: overCapacityXpMult({ state, empire, class: leader.class }) })
	leader.engaged = false
	leader.battleKills = 0
}

function release({ state, empire, leader }: FinishBattleParams): void {
	finishBattle({ state, empire, leader })
	leader.assignment = { kind: "none" }
}

function apply({ state, command }: LeaderParams): void {
	const leaders = state.leaders[command.empire]!
	const { empire } = command
	if (command.kind === "recruit-leader") {
		const pool = leaders.pools[command.class]
		const candidate = pool[command.candidateIndex]!
		state.stockpiles[empire]!.resources.unity -= recruitCost({ state, empire, candidate })
		POOL.enlist({ state, empire, candidate, isHeir: false })
		pool[command.candidateIndex] = POOL.draw({ state, empire, class: command.class, rng: STATE.rng({ state }) })
	} else if (command.kind === "dismiss-leader") {
		leaders.roster = leaders.roster.filter((entry) => entry.id !== command.leader)
	} else if (command.kind === "assign-leader") {
		const leader = leaders.roster.find((entry) => entry.id === command.leader)!
		release({ state, empire, leader })
		leader.assignment = command.target
	} else {
		const leader = leaders.roster.find((entry) => entry.id === command.leader)!
		PROGRESSION.adopt({ leader, trait: command.trait })
		leader.offer = []
		MODIFIERS.invalidate()
	}
	refreshUpkeep({ state, empire })
}

function tidy({ state, empire }: EmpireRef): void {
	for (const leader of state.leaders[empire]!.roster) {
		if (!targetExists({ state, empire, target: leader.assignment })) release({ state, empire, leader })
	}
}

function monthlyBase({ leader }: MonthlyBaseParams): number {
	if (leader.isRuler) return CONSTANTS.leaderRulerExperience
	if (leader.isHeir) return CONSTANTS.leaderHeirExperience
	if (leader.council !== "") return CONSTANTS.leaderAssignedMonthlyExperience + CONSTANTS.leaderCouncilorMonthlyExperience
	return leader.assignment.kind === "none" ? 0 : CONSTANTS.leaderAssignedMonthlyExperience
}

function gain({ state, empire }: EmpireGainParams): void {
	MODIFIERS.frozen(() => {
		const scales = new Map([...CLASS_ROWS.keys()].map((leaderClass) => [leaderClass, overCapacityXpMult({ state, empire, class: leaderClass })]))
		for (const leader of state.leaders[empire]!.roster) {
			grant({ state, empire, leader, amount: monthlyBase({ leader }), scale: scales.get(leader.class)! })
		}
	})
}

function dies({ state, empire, leader }: MonthlyGainParams): boolean {
	if (leader.isNode || LEGENDS.immortal({ state, empire, leader: leader.id }) || MUTATION.immortal({ state, empire, council: leader.council })) return false // M42, M36 bio.1115
	const annual = PROGRESSION.annualDeathChance({ age: PROGRESSION.age({ state, leader }), lifespanBonus: PROGRESSION.lifespanBonus({ state, empire, leader }) })
	return annual > 0 && STATE.rng({ state }).random() < annual / MONTHS_PER_YEAR
}

function bury({ state, empire }: EmpireGainParams): void {
	const leaders = state.leaders[empire]!
	const dead = MODIFIERS.frozen(() => leaders.roster.filter((leader) => dies({ state, empire, leader })))
	if (dead.length === 0) return
	leaders.roster = leaders.roster.filter((leader) => !dead.includes(leader))
	const rng = STATE.rng({ state })
	if (dead.some((leader) => leader.isRuler)) SUCCESSION.rulerDied({ state, empire, rng })
	if (dead.some((leader) => leader.isHeir)) SUCCESSION.ensureHeir({ state, empire, rng })
}

function month({ state }: StepParams): void {
	state.leaders.forEach((leaders, empire) => {
		tidy({ state, empire })
		if (!state.stockpiles[empire]!.deficits.unity) gain({ state, empire })
		bury({ state, empire })
		SUCCESSION.termEnded({ state, empire, rng: STATE.rng({ state }) })
		if (state.day % PROGRESSION.DAYS_PER_YEAR === 0) NEGATIVES.yearly({ state, empire, rng: STATE.rng({ state }) })
		if (state.day >= leaders.poolRefreshDay) POOL.refresh({ state, empire, rng: STATE.rng({ state }) })
		refreshUpkeep({ state, empire })
	})
}

function kills({ state, fleet, destroyed }: KillsParams): number {
	return destroyed.filter((entry) => entry.system === fleet.system && entry.empire !== fleet.empire && COMBAT.hostile({ state, a: fleet.empire, b: entry.empire })).length
}

function day({ state, destroyed }: DayParams): void {
	const fought = new Set(state.combat.fought)
	state.leaders.forEach((leaders, empire) => {
		for (const leader of leaders.roster) {
			if (leader.assignment.kind !== "fleet") continue
			const fleet = FLEETS.find({ state, id: leader.assignment.id })
			if (fleet === undefined) release({ state, empire, leader })
			else if (fought.has(fleet.id)) {
				leader.engaged = true
				leader.battleKills += kills({ state, fleet, destroyed })
			} else finishBattle({ state, empire, leader })
		}
	})
}

function hire({ state, empire, rng, class: leaderClass, target }: HireParams): void {
	const candidate = POOL.draw({ state, empire, class: leaderClass, rng })
	POOL.enlist({ state, empire, candidate, isHeir: false }).assignment = target
}

function award({ state, empire, leader, amount }: AwardParams): void {
	grant({ state, empire, leader, amount, scale: overCapacityXpMult({ state, empire, class: leader.class }) })
}

function recruitReward({ state, empire, rng, class: leaderClass, level }: RecruitRewardParams): Leader {
	const leader = POOL.enlist({ state, empire, candidate: POOL.draw({ state, empire, class: leaderClass, rng }), isHeir: false })
	PROGRESSION.award({ state, empire, leader, amount: PROGRESSION.XP_THRESHOLDS[level - 2]!, choices: PROGRESSION.choices({ state, empire }), rng })
	refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
	return leader
}

function seedEmpire({ state, empire, rng }: SeedEmpireParams): void {
	const leaders = emptyLeaders()
	state.leaders[empire] = leaders
	POOL.refresh({ state, empire, rng })
	SUCCESSION.seed({ state, empire, rng })
	const core = state.sectors.list.find((sector) => sector.core && sector.empire === empire)
	const scout = FLEETS.ofRole({state,empire,role:"survey"})[0]
	const homeFleet = state.fleets.fleets.find((fleet) => fleet.empire === empire && fleet.role === "military")
	hire({ state, empire, rng, class: "official", target: core ? { kind: "sector", id: core.id } : { kind: "none" } })
	hire({ state, empire, rng, class: "scientist", target: scout ? { kind: "fleet", id: scout.id } : { kind: "none" } })
	hire({ state, empire, rng, class: "commander", target: homeFleet ? { kind: "fleet", id: homeFleet.id } : { kind: "none" } })
	COUNCIL_NODES.ensure({ state, empire })
	refreshUpkeep({ state, empire })
}

function seed({ state }: StepParams): void {
	state.leaders = []
	const rng = RNG.createStringRng({ seed: `${state.seed}:leaders` })
	for (let empire = 0; empire < state.species.length; empire++) seedEmpire({ state, empire, rng })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Leaders", source: LEADER_EFFECTS.modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const LEADERS = { award, recruitReward, seedEmpire, registration, validate, apply, month, day, seed, counted, capOf, overCapacityXpMult, refreshUpkeep, targetKey }
