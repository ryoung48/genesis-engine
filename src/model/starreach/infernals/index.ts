import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { GameState } from "@/model/starreach/state/types"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { INFERNAL_FORGER } from "@/model/starreach/infernals/forger"
import { ECONOMY } from "@/model/starreach/economy"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { INFERNAL_LUSUS } from "@/model/starreach/infernals/lusus"
import { INFERNAL_TRIANGULATION } from "@/model/starreach/infernals/triangulation"
import { INFERNAL_TRAITS } from "@/model/starreach/infernals/traits"
import { INFERNAL_WORLD } from "@/model/starreach/infernals/world"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type { EmpireRef, RowsParams, RuleParams, StateRef, StoryEventRef } from "@/model/starreach/infernals/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const RED_GIANT = TABLES.infernals().constants[0].redGiant
const ORIGIN = "red-giant"
const TYPE = "situation-red-giant-expansion"
const START_EVENT = "infernals.45"
const INVESTIGATION = "red_giant_investigation_progress"
const STARTED = "red_giant_situation_started"
const DAWN_ORIGIN = "cosmic-dawn"
const DAWN_PROJECT = "inf-origin-cosmic-dawn-drilling"
const DAWN_STARTED = "cosmic_dawn_drilling_started"
const STAGE_PREFIX = "red-giant-stage-"
const STAGE_APPLIED = "red_giant_stage_applied"
const STAGE_IDS = [1, 2, 3, 4, 5].map((stage) => `${STAGE_PREFIX}${stage}`)
const TUNNEL_JOBS = TABLES.infernals().constants[0].tunnelJobs
const ENTROPY = "entropy-crystals"
const DEFICIT = "entropy-crystals-deficit" // common/strategic_resources/00_strategic_resources.txt:546 deficit_modifier, static_modifiers/24_static_modifiers_infernals.txt:79
const COLONY_MODIFIERS = new Set([...STAGE_IDS, "red-giant-protect-mod", "red-giant-exploit-mod", "red-giant-exploded", "red-giant-exploded-mitigated", "red-giant-calmed-mod", "crisis-conduit-buff"]) // M43f: the conduit buff (infernals_crisis_events.txt:1344); events/infernals_1_events.txt:4415-4465, static_modifiers/24_static_modifiers_infernals.txt:156-168
const TRIANGULATE = "world:triangulate:"
const DEVASTATE = "world:devastate:"
const PODS = "world:flag-add:cd_pods_var:"
const POD_FLAG = "cd_pods_var"
const HOMEWORLD = "cosmic_dawn_homeworld"
const PLANET_SIZE = "world:planet-size:"
const LUSUS_EVENTS = new Set(INFERNAL_LUSUS.EVENTS)
const ABORTS: Record<string, string[]> = {
	"inf-origin-red-giant-triangulation": ["lusus_contact_completed", "red_giant_triangulated"], // common/special_projects/00_projects_infernals.txt:123-130
	"inf-origin-red-giant-board-station": ["lusus_contact_parlay"], // 00_projects_infernals.txt:185-190
	"inf-origin-red-giant-parlay": ["lusus_contact_board_station"], // 00_projects_infernals.txt:213-218
}
const EVENTS = new Map(TABLES.infernals().events.map((row) => [row.id, row]))
const ROWS = new Map(TABLES.infernals().stages.map((row) => [row.id, row]))

function active({ state, empire }: EmpireRef) {
	return state.situations.active.find((situation) => situation.type === TYPE && situation.empire === empire)
}

function begin({ state, empire }: EmpireRef): void {
	if (FLAGS.value({ state, empire, flag: STARTED }) > 0 || state.day < RED_GIANT.startDays) return
	FLAGS.raise({ state, empire, flag: STARTED })
	SITUATION.run({ state, ops: [{ op: "spawn-event", name: START_EVENT, amount: 0, scaled: false, days: 0, floor: 0, cap: 0, guard: { op: "const", value: true }, group: 0, branch: 0, weight: 0, target: false }], empire, scale: 1, handlers: SITUATION.handlers({}) })
}

function dig({ state, empire }: EmpireRef): void {
	if (FLAGS.value({ state, empire, flag: DAWN_STARTED }) > 0 || state.day < RED_GIANT.dawnStartDays) return
	FLAGS.raise({ state, empire, flag: DAWN_STARTED })
	EVENT_PROJECTS.startStory({ state, empire, id: DAWN_PROJECT, clues: 0, system: state.galaxy.homes[empire]!, body: -1 })
}

function investigate({ state, empire }: EmpireRef): void {
	const situation = active({ state, empire })
	if (situation === undefined) return
	if (situation.approach === "find-the-cause") FLAGS.add({ state, empire, flag: INVESTIGATION, amount: RED_GIANT.findCauseInvestigation })
	else if (situation.approach === "reassure-public") FLAGS.add({ state, empire, flag: INVESTIGATION, amount: RED_GIANT.reassureInvestigation })
}

function enter({ state, empire }: EmpireRef): void {
	const situation = active({ state, empire })
	if (situation === undefined) return
	const stage = SITUATION.stageOf({ row: SITUATION.row({ type: TYPE }), progress: situation.progress }) + 1
	const ledger = FLAGS.of({ state, empire })
	if (ledger[STAGE_APPLIED] === stage) return
	ledger[STAGE_APPLIED] = stage
	for (const colony of state.colonies) {
		if (colony.system !== state.galaxy.homes[empire]) continue
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
		if (record === undefined) continue
		record.modifiers = record.modifiers.filter((entry) => !STAGE_IDS.includes(entry.id))
		record.modifiers.push({ id: `${STAGE_PREFIX}${stage}`, expires: -1 })
	}
}

function storyEvent({ state, empire, event }: StoryEventRef): boolean {
	const row = EVENTS.get(event)
	if (row === undefined) return false
	const lusus = LUSUS_EVENTS.has(event) ? INFERNAL_LUSUS.systemOf({ state, empire }) : -1
	STORY_EFFECTS.apply({ state, empire, ops: row.ops, where: { system: lusus >= 0 ? lusus : state.galaxy.homes[empire]!, body: -1 }, rng: EVENT_ROLLS.rng({ state, key: `infernals:${row.id}:${empire}` }) })
	return true
}

function abort({ state, empire }: EmpireRef): void {
	state.events.chains = state.events.chains.filter((chain) => chain.empire !== empire || !(ABORTS[chain.template] ?? []).some((flag) => FLAGS.value({ state, empire, flag }) > 0))
}

function watchLusus({ state, empire }: EmpireRef): void {
	for (const found of INFERNAL_LUSUS.watch({ state, empire })) storyEvent({ state, empire, event: found.event })
	abort({ state, empire })
}

function month({ state }: StateRef): void {
	for (let empire = 0; empire < state.empireTypes.length; empire++) {
		if (ACTOR_ROSTER.isActor({ state, empire })) continue
		const origin = state.empireTypes[empire]!.origin
		if (origin === DAWN_ORIGIN) dig({ state, empire })
		if (origin !== ORIGIN) continue
		watchLusus({ state, empire })
		begin({ state, empire })
		investigate({ state, empire })
		enter({ state, empire })
	}
}

function rowTotal({ ids, total }: RowsParams): void {
	for (const id of ids) for (const entry of ROWS.get(id)!.modifiers) total[entry.key] = (total[entry.key] ?? 0) + entry.value
}

function stageModifiers({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const total: Record<string, number> = {}
	const ids = (SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.modifiers ?? []).map((entry) => entry.id).filter((id) => COLONY_MODIFIERS.has(id))
	rowTotal({ ids, total })
	const pods = FLAGS.value({ state, empire: colony.empire, flag: POD_FLAG })
	if (pods > 0 && FLAGS.value({ state, empire: colony.empire, flag: HOMEWORLD }) > 0 && SECTOR_RECORDS.coreOf({ state, empire: colony.empire })?.capital === colony.id) {
		total["district-cap"] = (total["district-cap"] ?? 0) + pods // common/deposits/15_infernals_deposits.txt:123-126 d_cd_ancient_tunnels planet_max_districts_add * cd_pods_var
		for (const row of TUNNEL_JOBS) if (FLAGS.value({ state, empire: colony.empire, flag: row.flag }) > 0) for (const entry of row.modifiers) total[entry.key] = (total[entry.key] ?? 0) + entry.value * pods // :128-151 job bonuses of the chosen option, each times cd_pods_var
	}
	return total as ModifierSet
}

function deficitModifiers({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const stock = state.stockpiles[scope.empire]
	if (stock === undefined || stock.resources[ENTROPY] > 0 || stock.net[ENTROPY] >= 0) return {}
	const total: Record<string, number> = {}
	rowTotal({ ids: [DEFICIT], total })
	return total as ModifierSet
}

function startEffects({ state }: { state: GameState }): void {
	INFERNAL_FORGER.reroll({ state })
	for (const row of TABLES.infernals().civicStart) {
		for (let empire = 0; empire < state.governments.length; empire++) {
			if (ACTOR_ROSTER.isActor({ state, empire }) || !row.civics.some((civic) => state.governments[empire]!.civics.includes(civic))) continue
			STORY_EFFECTS.apply({ state, empire, ops: row.ops, where: { system: state.galaxy.homes[empire]!, body: ECONOMY.homeBody({ state, empire }) }, rng: EVENT_ROLLS.rng({ state, key: `infernals:start:${empire}` }) }) // events/infernals_1_events.txt:23-113 (infernals.10)
		}
	}
}

const registration: DomainRegistration = { modifierSources: [{ label: "Red giant", source: stageModifiers }, { label: "Infernal traits", source: INFERNAL_TRAITS.modifierSource }, { label: "Entropy crystal shortage", source: deficitModifiers }], aiSteps: [], monthlySteps: [month], generationSteps: [INFERNAL_WORLD.seed, startEffects] }

function scriptedRule({ state, empire, name }: RuleParams): boolean {
	if (name.startsWith(DEVASTATE)) {
		for (const colony of state.colonies.filter((entry) => entry.system === state.galaxy.homes[empire])) DEVASTATION.add({ state, colony: colony.id, amount: Number(name.slice(DEVASTATE.length)) }) // events/infernals_1_events.txt:add_planet_devastation = 70
		return true
	}
	if (name.startsWith(PODS)) {
		FLAGS.add({ state, empire, flag: POD_FLAG, amount: Number(name.slice(PODS.length)) })
		return true
	}
	if (name.startsWith(PLANET_SIZE)) {
		STORY_EFFECTS.apply({ state, empire, ops: [{ op: "planet-size", amount: Number(name.slice(PLANET_SIZE.length)) }], where: { system: state.galaxy.homes[empire]!, body: -1 }, rng: EVENT_ROLLS.rng({ state, key: `infernals:size:${empire}` }) })
		return true
	}
	if (!name.startsWith(TRIANGULATE)) return INFERNAL_WORLD.rule({ state, empire, name })
	INFERNAL_TRIANGULATION.start({ state, empire, count: Number(name.slice(TRIANGULATE.length)) })
	return true
}

export const INFERNALS = { registration, storyEvent, scriptedRule, lususRule: INFERNAL_LUSUS.spawn, unstable: INFERNAL_WORLD.unstable }
