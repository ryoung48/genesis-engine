import { FALLEN_GUARDIANS } from "@/model/starreach/actors/fallen/guardians"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { CONDITIONS } from "@/model/starreach/conditions"
import { NOMADS } from "@/model/starreach/nomads"
import { HYPERTHERMIA_CENTRIFUGES } from "@/model/starreach/crisis-paths/hyperthermia/centrifuges"
import { CONDUITS } from "@/model/starreach/crisis-paths/hyperthermia/conduits"
import { HYPERTHERMIA_CHANGES } from "@/model/starreach/crisis-paths/hyperthermia/changes"
import { HYPERTHERMIA_CRUCIBLE } from "@/model/starreach/crisis-paths/hyperthermia/crucible"
import type { BombardedRef, LadderRef, CoalitionWeightRef, HyperRuleRef, HyperEventRef, HyperLevelRef, HyperRef, LevelGateRef, OptionWeightRow, WarRef } from "@/model/starreach/crisis-paths/hyperthermia/types"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { INTEL } from "@/model/starreach/espionage/intel"
import { FLAGS } from "@/model/starreach/flags"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { MEGASTRUCTURE_CRUCIBLES } from "@/model/starreach/megastructures/crucibles"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SITUATION } from "@/model/starreach/situations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { Predicate } from "@/model/starreach/tables/types"
import { WAR } from "@/model/starreach/war"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const DIFFICULTY = TABLES.actors().constants[0].difficulty
const PATH = TABLES.crisisPaths()
const LEVEL_ROWS = PATH.levels.filter((row) => row.path === "hyperthermia")
const TIMER_TYPE = "situation-galactic-hyperthermia-timer"
const MAIN_TYPE = "situation-galactic-hyperthermia"
const START_EVENT = "infernals.1000" // ascension_perks/00_ascension_perks.txt:763
const PERSONALITY_ID = "hyperthermia-empire" // ascension_perks/00_ascension_perks.txt:762 set_ai_personality, personalities/00_personalities.txt:2012
const LEVEL_EVENTS = ["infernals.1005", "infernals.1010", "infernals.1015", "infernals.1025", "infernals.1030"] // crisis_levels/00_crisis_levels.txt:894, 916, 938, 975, 1006
const ONGOING = "Hyperthermia_ongoing" // crisis_levels/00_crisis_levels.txt:1005
const HAPPENED = "Hyperthermia_happened" // events/infernals_crisis_events.txt:1091
const GATED_LEVELS = [4, 5] // crisis_levels/00_crisis_levels.txt:960-969, 996-1005 (NOT ongoing, NOT happened)
const COALITION_FLAG = "anti_hyperthermia_coalition" // events/infernals_crisis_events.txt:480
const FALLEN_FLAG = "anti_hyperthermia_fe" // common/scripted_effects/infernals_effects.txt:519
const STAGE_TWO_FLAG = "hyperthermia_stage_two" // M43c bookkeeping: infernals.1035 ran
const WAR_FLAG = "hyperthermia_war" // M43c bookkeeping: infernals.1041 ran
const STAGE_TWO_PROGRESS = 140 // common/situations/13_infernal_situations.txt:690 stage_1 end of the timer
const FALLEN_ATTACKERS: Record<number, number> = { 3: 1, 4: 2, 5: 4, 6: 6 } // events/infernals_crisis_events.txt:410-427 (switch is_difficulty)
const CONDUIT_BASE_DAYS = 90 // common/script_values/00_script_values.txt:3285-3293 gh_conduit_interval_value
const AI_BASE = 1 // ai_chance blocks of infernals.1040 name no base; the default option weight of 1 is the engine's rule, which no file shows
const OPINION_MODIFIER = "hyperthermia-empire" // common/opinion_modifiers/00_opinion_modifiers_infernals.txt:39
const OPINION_BASE = -50 // :49
const OPINION_LEVEL_STEPS: [number, number][] = [[3, -50], [4, -100], [5, -150]] // :50-66
const OPINION_MIN_INTEL = 2 // :45 has_intel_level government level >= 2
const VOLCANIC = "volcanic" // events/infernals_crisis_events.txt:1652 pc_volcanic
const RED_STARS = ["m", "red-giant"] // events/infernals_crisis_events.txt:1261 pc_m_star, pc_m_giant_star, taken from the system's primary star class

function scripted({ state, record }: HyperRef): Record<string, () => void> {
	return {
		spawn_hyperthermia_systems: () => HYPERTHERMIA_CHANGES.spawnCoreSystems({ state, record }),
		spawn_hyperthermia_wormholes: () => HYPERTHERMIA_CHANGES.spawnCoreWormholes({ state, record }),
		spawn_hyperthermia_lanes: () => HYPERTHERMIA_CHANGES.spawnCoreLanes({ state, record }),
		hyperthermia_galaxy_effect: () => HYPERTHERMIA_CHANGES.applyGalaxyEffect({ state, record }),
	}
}

function ethic(ids: string[]): Predicate {
	return { op: "or", args: ids.flatMap((id) => [{ op: "has-ethic", value: id }, { op: "has-ethic", value: `fanatic-${id}` }]) } as Predicate
}

const XENOPHOBE = ethic(["insular"])
const XENOPHILE = ethic(["open"])
const MILITARIST = ethic(["martial"])
const PACIFIST = ethic(["peaceful"])
const INWARDS = { op: "has-civic", value: "inwards-perfection" } as Predicate
const COALITION_WEIGHTS: OptionWeightRow[] = [ // events/infernals_crisis_events.txt:437-480 option a
	{ add: 5, when: XENOPHOBE },
	{ add: 5, when: XENOPHILE },
	{ add: 5, when: MILITARIST },
	{ add: 15, when: { op: "has-ascension-perk", value: "defender-of-the-galaxy" } },
	{ add: 5, when: { op: "community-member", value: true } },
	{ add: 10, when: { op: "or", args: [{ op: "is-custodian", value: true }, { op: "is-emperor", value: true }] } },
]
const NEUTRAL_WEIGHTS: OptionWeightRow[] = [ // :525-565 options c and d (the infernal option c adds 10 for xenophile, d does not)
	{ add: 10, when: PACIFIST },
	{ add: 25, when: INWARDS },
	{ add: 5, when: { op: "not", arg: { op: "community-member", value: true } } },
]
const INFERNAL_NEUTRAL: OptionWeightRow = { add: 10, when: XENOPHILE }
const FALLEN_WEIGHT = 25 // :460-464
const NEIGHBOR_WEIGHT = 10 // :465-469

function globalFlag({ state, flag }: { state: HyperRef["state"]; flag: string }): boolean {
	return state.flags.some((ledger) => (ledger?.[flag] ?? 0) > 0)
}

function fire({ state, record, event }: HyperEventRef): void {
	const op = { op: "spawn-event", name: event, amount: 0, scaled: false, days: 0, floor: 0, cap: 0, guard: { op: "const", value: true }, group: 0, branch: 0, weight: 0, target: false }
	SITUATION.run({ state, ops: [op as never], empire: record.empire, scale: 1, handlers: SITUATION.handlers({ scripted: scripted({ state, record }) }) })
}

function gateOpen({ state, empire, level, flags }: LevelGateRef): boolean {
	if (!flags.every((flag) => FLAGS.value({ state, empire, flag }) > 0)) return false
	return !GATED_LEVELS.includes(level) || (!globalFlag({ state, flag: ONGOING }) && !globalFlag({ state, flag: HAPPENED }))
}

function allowed({ state, record, level }: HyperLevelRef): boolean {
	return gateOpen({ state, empire: record.empire, level, flags: LEVEL_ROWS[level - 1]!.flags })
}

function begin({ state, record }: HyperRef): void {
	PERSONALITY.assign({ state, empire: record.empire, id: PERSONALITY_ID })
	fire({ state, record, event: START_EVENT })
}

function unlocked({ state, record }: HyperRef): void {
	if (record.level === LEVEL_EVENTS.length) FLAGS.raise({ state, empire: record.empire, flag: ONGOING })
	fire({ state, record, event: LEVEL_EVENTS[record.level - 1]! })
}

function ownedSystems({ state, record }: HyperRef): number[] {
	const owned: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === record.empire) owned.push(system)
	})
	return owned
}

function yearly({ state, record }: HyperRef): void {
	if (record.level < 1) return
	const volcanics = state.colonies.filter((colony) => colony.empire === record.empire && state.worlds.bodies.classId[colony.body] === VOLCANIC).length
	OBJECTIVES.complete({ state, record, id: "crisobj-own-volcanics", times: volcanics })
}

function redStars({ state, record }: HyperRef): number {
	const held = NOMADS.isNomad({ state, empire: record.empire }) ? HYPERTHERMIA_CENTRIFUGES.waystationSystems({ state, record }) : ownedSystems({ state, record }) // events/infernals_crisis_events.txt:1245-1262 a nomadic holder counts the systems of its waystations of level 2 or more
	return held.filter((system) => RED_STARS.includes(state.worlds.systems.starClass[system]!)).length
}

function conduitInterval({ state, record }: HyperRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: record.empire } })
	return Math.max(0, CONDUIT_BASE_DAYS + (mods["conduit-spawnrate"] ?? 0)) * Math.max(0, 1 + (mods["conduit-spawnrate-switch"] ?? 0))
}

function cycle({ state, record }: HyperRef): void {
	if (MEGASTRUCTURE_CRUCIBLES.cycling({ state, empire: record.empire }).length === 0 || record.hyper.stopped) return
	if (record.hyper.conduitDay < 0) record.hyper.conduitDay = state.day + conduitInterval({ state, record })
	if (state.day < record.hyper.conduitDay) return
	record.hyper.conduitDay = state.day + conduitInterval({ state, record })
	CONDUITS.spawn({ state, record })
}

function weightOf({ state, empire, rows }: { state: HyperRef["state"]; empire: number; rows: OptionWeightRow[] }): number {
	const scope = SITUATION.context({ state, empire })
	return rows.reduce((sum, row) => sum + (CONDITIONS.evaluate({ predicate: row.when, context: scope }) ? row.add : 0), AI_BASE)
}

function neighbors({ state, a, b }: { state: HyperRef["state"]; a: number; b: number }): boolean {
	const { galaxy } = state
	for (let lane = 0; lane < galaxy.laneCount; lane++) {
		const first = galaxy.systemOwner[galaxy.lanes[2 * lane]!]
		const second = galaxy.systemOwner[galaxy.lanes[2 * lane + 1]!]
		if ((first === a && second === b) || (first === b && second === a)) return true
	}
	return false
}

function coalitionChance({ state, empire, crisis }: CoalitionWeightRef): number {
	const kind = ACTOR_ROSTER.kindOf({ state, empire })
	const infernal = CONDITIONS.evaluate({ predicate: { op: "species-class", value: "infernal" }, context: SITUATION.context({ state, empire }) })
	let join = weightOf({ state, empire, rows: COALITION_WEIGHTS })
	if (kind === "fallen" && !infernal) join += FALLEN_WEIGHT
	if (neighbors({ state, a: empire, b: crisis })) join += NEIGHBOR_WEIGHT
	const neutral = weightOf({ state, empire, rows: NEUTRAL_WEIGHTS }) + (infernal ? INFERNAL_NEUTRAL.add * Number(CONDITIONS.evaluate({ predicate: INFERNAL_NEUTRAL.when, context: SITUATION.context({ state, empire }) })) : 0)
	return join / (join + neutral)
}

function decide({ state, record }: HyperRef): number[] {
	const rng = STATE.rng({ state })
	const joined: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === record.empire || state.wars.eliminated.includes(empire)) continue
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if (kind !== "regular" && !(kind === "fallen" && FLAGS.value({ state, empire, flag: FALLEN_FLAG }) > 0)) continue
		if (RELATIONS.genocidal({ state, empire })) continue
		if (rng.random() >= coalitionChance({ state, empire, crisis: record.empire })) continue
		FLAGS.raise({ state, empire, flag: COALITION_FLAG })
		joined.push(empire)
	}
	return joined
}

function fallenAttackers({ state, record }: HyperRef): void {
	const rng = STATE.rng({ state })
	const draws = FALLEN_ATTACKERS[DIFFICULTY] ?? 0
	for (let draw = 0; draw < draws; draw++) {
		const pool = ACTOR_ROSTER.ofKind({ state, kind: "fallen" })
			.map((entry) => entry.empire)
			.filter((empire) => !RELATIONS.atWar({ state, a: empire, b: record.empire }) && FLAGS.value({ state, empire, flag: FALLEN_FLAG }) === 0)
		if (pool.length === 0) return
		FLAGS.raise({ state, empire: pool[rng.randint(0, pool.length - 1)]!, flag: FALLEN_FLAG })
	}
}

function stageTwo({ state, record }: HyperRef): void {
	FLAGS.raise({ state, empire: record.empire, flag: STAGE_TWO_FLAG })
	fallenAttackers({ state, record })
	decide({ state, record })
}

const SUPERIOR = 3 // community/scopes levelOf: 3 is "superior" (ratio >= RELATIVE_POWER_SUPERIOR 1.5, common/defines/00_defines.txt:737)
const EQUIVALENT = 2 // levelOf: neither side beyond RELATIVE_POWER_SUPERIOR

function playableFree({ state, free }: { state: HyperRef["state"]; free: number[] }): number[] {
	return free.filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
}

function ladderPick({ state, candidates, crisis }: LadderRef): number {
	const rng = STATE.rng({ state })
	const power = (empire: number) => COMMUNITY_SCOPES.relation({ state, subject: empire, other: crisis }).power
	const superior = candidates.filter((empire) => power(empire).fleet >= SUPERIOR)
	if (superior.length > 0) return superior[rng.randint(0, superior.length - 1)]!
	const equivalent = candidates.filter((empire) => power(empire).all >= EQUIVALENT)
	const pool = equivalent.length > 0 ? equivalent : candidates
	return pool[rng.randint(0, pool.length - 1)]!
}

function leaderOf({ state, coalition, crisis }: WarRef): number {
	const free = coalition.filter((empire) => SUBJECT_RECORDS.overlordOf({ state, subject: empire }) < 0)
	const holds = (empire: number, op: "is-emperor" | "is-custodian") => CONDITIONS.evaluate({ predicate: { op, value: true } as Predicate, context: SITUATION.context({ state, empire }) })
	const emperor = free.find((empire) => holds(empire, "is-emperor"))
	if (emperor !== undefined) return emperor
	const custodian = free.find((empire) => holds(empire, "is-custodian"))
	if (custodian !== undefined) return custodian
	const fallen = free.filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "fallen")
	if (fallen.length > 0) return fallen[STATE.rng({ state }).randint(0, fallen.length - 1)]!
	const players = playableFree({ state, free })
	return ladderPick({ state, candidates: players.length > 0 ? players : free, crisis })
}

function leaveBodies({ state, empire }: { state: HyperRef["state"]; empire: number }): void {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation !== undefined) FEDERATIONS.depart({ state, federation, empire, how: "kicked" })
	if (state.community.formed && state.community.members.includes(empire)) MEMBERSHIP.depart({ state, empire })
}

function declareWar({ state, record }: HyperRef): void {
	FALLEN_GUARDIANS.mark({ state }) // infernals.1041 (events/infernals_crisis_events.txt:592)
	FLAGS.raise({ state, empire: record.empire, flag: WAR_FLAG })
	record.declared = true
	leaveBodies({ state, empire: record.empire })
	const coalition = [...Array(state.galaxy.homes.length).keys()].filter((empire) => FLAGS.value({ state, empire, flag: COALITION_FLAG }) > 0 && !state.wars.eliminated.includes(empire))
	for (const subject of SUBJECT_RECORDS.ofOverlord({ state, overlord: record.empire })) leaveBodies({ state, empire: subject.subject })
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === record.empire || ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.wars.eliminated.includes(empire)) continue
		SITUATION.start({ state, type: MAIN_TYPE, empire, target: record.empire }).flags.push("hyperthermia_counter")
	}
	if (coalition.length === 0) return
	const leader = leaderOf({ state, coalition, crisis: record.empire })
	RELATIONS.meet({ state, a: leader, b: record.empire })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire: leader, target: record.empire, goal: "declared-crisis" } })
	const war = WAR_RECORDS.between({ state, a: leader, b: record.empire })[0]
	if (war === undefined) return
	for (const empire of coalition) if (empire !== leader && SUBJECT_RECORDS.overlordOf({ state, subject: empire }) < 0) WAR.enroll({ state, war, empire, side: "attackers" })
}

function opinions({ state, record }: HyperRef): void {
	for (let holder = 0; holder < state.galaxy.homes.length; holder++) {
		if (holder === record.empire) continue
		const known = RELATIONS.hasContact({ state, a: holder, b: record.empire }) && (record.level >= 5 || INTEL.levelOf({ state, holder, target: record.empire }) >= OPINION_MIN_INTEL)
		const infernal = CONDITIONS.evaluate({ predicate: { op: "species-class", value: "infernal" }, context: SITUATION.context({ state, empire: holder }) })
		const exempt = infernal || FLAGS.value({ state, empire: holder, flag: "crisis_level:crisis_hyperthermia_level_1" }) > 0
		let value = 0
		if (record.level >= 2 && !exempt && known) {
			value = OPINION_BASE
			for (const [level, step] of OPINION_LEVEL_STEPS) if (record.level >= level && (level !== 3 || FLAGS.value({ state, empire: record.empire, flag: "Hyperthermia_Lv4_denied" }) === 0)) value += step
		}
		OPINION.setRecord({ state, holder, target: record.empire, modifier: OPINION_MODIFIER, value })
	}
}

function crisisFlow({ state, record }: HyperRef): void {
	const timer = state.situations.active.find((entry) => entry.type === TIMER_TYPE && entry.empire === record.empire)
	if (timer !== undefined && timer.progress >= STAGE_TWO_PROGRESS && FLAGS.value({ state, empire: record.empire, flag: STAGE_TWO_FLAG }) === 0) stageTwo({ state, record })
	const main = state.situations.active.find((entry) => entry.type === MAIN_TYPE && entry.empire === record.empire)
	if (main !== undefined && FLAGS.value({ state, empire: record.empire, flag: WAR_FLAG }) === 0) declareWar({ state, record })
	const won = state.situations.records.some((entry) => entry.type === MAIN_TYPE && entry.empire === record.empire && entry.outcome === "complete")
	if (won && !record.hyper.won) win({ state, record })
}

function win({ state, record }: HyperRef): void {
	record.hyper.won = true
	delete FLAGS.of({ state, empire: record.empire })[ONGOING]
	FLAGS.raise({ state, empire: record.empire, flag: HAPPENED })
	HYPERTHERMIA_CHANGES.convertSpecies({ state, record })
	HYPERTHERMIA_CHANGES.grantRelic({ state, record })
	record.hyper.ended = "won"
	HYPERTHERMIA_CHANGES.declareVictory({ state, record })
}

function month({ state, record }: HyperRef): void {
	if (record.hyper.won || record.hyper.ended !== "") return
	HYPERTHERMIA_CRUCIBLE.watch({ state, record })
	if (record.level >= 1) {
		OBJECTIVES.complete({ state, record, id: "crisobj-own-red-stars", times: redStars({ state, record }) })
		HYPERTHERMIA_CENTRIFUGES.month({ state, record })
		cycle({ state, record })
		CONDUITS.month({ state, record })
	}
	opinions({ state, record })
	crisisFlow({ state, record })
}

function scriptedRule({ state, empire, name }: HyperRuleRef): boolean {
	const record = state.crisisPaths.records.find((entry) => entry.path === "hyperthermia" && entry.empire === empire)
	const handler = record === undefined ? undefined : scripted({ state, record })[name]
	if (handler === undefined) return false
	handler()
	return true
}

const FIRESTORM_STANCE = "orbital-bombardment-firestorm" // bombardment_stances/00_bombardment_stances.txt:487
const FULL_DEVASTATION = 100 // events/infernals_crisis_events.txt:1556 planet_devastation >= 100

function bombarded({ state, colony, bomber }: BombardedRef): void { // events/infernals_crisis_events.txt:1540 infernals.2005, on_planet_bombarded
	const record = state.crisisPaths.records.find((entry) => entry.path === "hyperthermia" && entry.empire === bomber)
	if (record === undefined || state.policies[bomber]?.held["orbital-bombardment"] !== FIRESTORM_STANCE) return
	if (DEVASTATION.of({ state, colony }) < FULL_DEVASTATION) return
	HYPERTHERMIA_CHANGES.destroyFirestormPlanet({ state, record, colony })
}

export const HYPERTHERMIA = { destroyed: HYPERTHERMIA_CRUCIBLE.destroyed, bombarded, begin, month, yearly, allowed, unlocked, scriptedRule }
