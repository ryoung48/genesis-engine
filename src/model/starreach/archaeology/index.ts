import type { CountParams, DifficultyParams, NearbyParams, PickParams, PlacedSite, SiteRef, SurveyChanceParams, SystemRef, WeightParams } from "@/model/starreach/archaeology/types"
import { FLEETS } from "@/model/starreach/fleets"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { BODIES } from "@/model/starreach/generation/bodies"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { FLAGS } from "@/model/starreach/flags"
import { TABLES } from "@/model/starreach/tables"
import type { EventChainTemplate, EventOptionTemplate, ProjectStepRow } from "@/model/starreach/tables/types"
import type { SiteRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.archaeology()
const ROWS = new Map(TABLE.sites.map((row) => [row.id, row]))
const STANCES = ["careful", "bold", "reverent"] as const
const SURVEY_HIT = 5
const SURVEY_MISS = 400
const SURVEY_REPEAT_FACTOR = 0.2
const REPEAT_FLAG = "discovered_site_until"
const REPEAT_DAYS = 1800
const MIN_STEPS = 3
const MAX_STEPS = 15
const NO_BODY = -1
const UNSUITABLE = new Set(["gas-giant", "asteroid", "crystal-asteroid", "hive-asteroid", "ice-asteroid"])

function row({ id }: SiteRef): SiteRow | undefined {
	return ROWS.get(id)
}

function optionTemplates(stage: ProjectStepRow): EventOptionTemplate[] {
	if (stage.options.length === 0) return [{ stance: STANCES[0], ethics: {}, outcomes: [{ weight: 1, tier: 0, reward: { kind: "story", ops: stage.immediate } }] }]
	return stage.options.map((option, choice) => ({
		stance: STANCES[choice % STANCES.length]!,
		ethics: {},
		outcomes: [{ weight: option.weight, tier: 0, reward: { kind: "story", ops: [...stage.immediate, ...option.ops] } }],
	}))
}

function templates(): EventChainTemplate[] {
	return TABLE.sites.map((site) => ({
		id: site.id,
		kind: "archaeology",
		subject: site.id,
		steps: site.stages.map((stage) => ({ options: optionTemplates(stage) })),
	}))
}

function projectTemplates(): EventChainTemplate[] { // M29b
	return TABLE.projects.map((project) => ({
		id: project.id,
		kind: "project",
		subject: `${project.department}-project`,
		steps: project.steps.map((step) => ({ options: optionTemplates(step) })),
	}))
}

function instances({ state, site }: CountParams): number {
	return state.events.chains.filter((chain) => chain.template === site).length + state.events.records.filter((record) => record.template === site).length
}

function surveyChance({ state, empire, ship }: SurveyChanceParams): number {
	const fleet = ship === undefined ? undefined : FLEETS.find({state,id:ship})
	const bonus = fleet ? FLEETS.modifiersOf({state,fleet})["discovery-site-chance"] ?? 0 : 0
	const repeat = (ACTOR_ROSTER.isActor({state,empire}) && ACTOR_ROSTER.runsAi({state,empire})) || FLAGS.value({state,empire,flag:REPEAT_FLAG}) > state.day
	const weight = SURVEY_HIT * Math.max(0,1+bonus) * (repeat ? SURVEY_REPEAT_FACTOR : 1)
	return weight / (SURVEY_MISS + weight)
}

function markFound({ state, empire }: SurveyChanceParams): void {
	FLAGS.atLeast({ state, empire, flag: REPEAT_FLAG, amount: state.day + REPEAT_DAYS })
}

function weightOf({ state, row: site, body }: WeightParams): number {
	const context = SYSTEM_TEMPLATES.contextOf({ contents: { bodies: state.worlds.bodies, systems: state.worlds.systems, nebulas: [] }, body })
	return Math.max(0, CONDITIONS.weight({ weight: site.weight, context }))
}

function candidates({state,body}: PickParams) {
	return TABLE.sites
		.filter((site) => site.spawn === "survey" && instances({ state, site: site.id }) < site.maxInstances)
		.map((site) => ({ site, weight: weightOf({ state, row: site, body }) }))
		.filter((entry) => entry.weight > 0)
}

function pick(params: PickParams): SiteRow | undefined {
	const {rng}=params
	const options = candidates(params)
	if (options.length === 0) return undefined
	return options[rng.weightedIndex({ length: options.length, weightAt: (index) => options[index]!.weight })]!.site
}

function difficulties({ row: site, rng }: DifficultyParams): number[] {
	return site.stages.map((stage) => rng.randint(stage.difficultyMin, stage.difficultyMax))
}

function placed({ state, system }: SystemRef): PlacedSite[] {
	const template = state.worlds.systems.template[system]
	const found: PlacedSite[] = []
	for (const placement of TABLE.placements) {
		const site = ROWS.get(placement.site)
		if (site === undefined || placement.template !== template) continue
		const bodies = BODIES.ofSystem({ state, system }).filter((body) => !BODIES.isStar({ state, body }))
		const body = bodies.find((entry) => state.worlds.bodies.classId[entry] === placement.planetClass) ?? bodies[0]
		if (body !== undefined) found.push({ row: site, body })
	}
	return found
}

function hostBody({ state, system }: NearbyParams): number {
	const taken = new Set(state.events.chains.filter((chain) => chain.kind === "archaeology").map((chain) => chain.body))
	const settled = new Set(state.colonies.map((colony) => colony.body)) // M29b: a site never lands on a colony
	const owner = state.galaxy.systemOwner[system]!
	if (owner >= 0 && state.galaxy.homes[owner] === system) settled.add(ECONOMY.homeBody({ state, empire: owner }))
	const bodies = BODIES.ofSystem({ state, system }).filter((body) => !BODIES.isStar({ state, body }) && !taken.has(body) && !settled.has(body) && state.worlds.bodies.classId[body] !== "removed")
	const rocky = bodies.filter((body) => !UNSUITABLE.has(state.worlds.bodies.classId[body]!)) // M29b: ex-gravitas style sites avoid gas giants and belts
	return rocky[0] ?? bodies[0] ?? NO_BODY
}

function nearby({ state, system }: NearbyParams): { system: number; body: number } | undefined {
	const { laneAdjOffset, laneAdjList, systemOwner } = state.galaxy
	const seen = new Set<number>([system])
	let frontier = [system]
	let fallback: { system: number; body: number } | undefined
	for (let steps = 1; steps <= MAX_STEPS && frontier.length > 0; steps++) {
		const next: number[] = []
		for (const current of frontier) {
			for (let index = laneAdjOffset[current]!; index < laneAdjOffset[current + 1]!; index++) {
				const other = laneAdjList[index]!
				if (seen.has(other)) continue
				seen.add(other)
				next.push(other)
				const body = hostBody({ state, system: other })
				if (systemOwner[other]! >= 0 || body === NO_BODY) continue
				if (steps >= MIN_STEPS) return { system: other, body }
				fallback ??= { system: other, body }
			}
		}
		frontier = next
	}
	return fallback
}

export const ARCHAEOLOGY = { row, candidates, templates, projectTemplates, instances, surveyChance, markFound, pick, difficulties, placed, nearby, hostBody, NO_BODY }
