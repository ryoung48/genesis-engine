import { TEXT } from "@/model/shared/text"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DISTANT_STARS } from "@/model/starreach/distant-stars"
import type {
	ClaimParams,
	FinishParams,
	GenerateParams,
	PayoutParams,
} from "@/model/starreach/events/discovery/types"
import { EVENT_RECORDS } from "@/model/starreach/events/records"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import type { BodyRollParams } from "@/model/starreach/events/spawn/types"
import type { ChainRef, DiscoveryWork } from "@/model/starreach/events/types"
import { FRONTIERS } from "@/model/starreach/frontiers"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { SITUATION } from "@/model/starreach/situations"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import type { StoryResult } from "@/model/starreach/story-effects/types"
import { TABLES } from "@/model/starreach/tables"
import type { StoryOp } from "@/model/starreach/tables/types"

const categories = TABLES.discoveries().map((entry) => {
	const frontier = FRONTIERS.category(entry.id)
	if (frontier)
		return {
			...entry,
			weight: frontier.weight,
			once: frontier.maxOnce,
			global: frontier.maxOnceGlobal,
		}
	const extra = TABLES.distantCategory(entry.id)
	return extra && extra.weight.modifiers.length
		? { ...entry, weight: extra.weight }
		: entry
})
const byId = new Map(categories.map((row) => [row.id, row]))
const placed = TABLES.archaeology()
	.sites.filter((site) => site.spawn === "scripted")
	.map((site) => ({ site, weight: 1 }))
const digDays = TABLES.eventRules().constants[0].digDays

function work({ state, chain }: ChainRef): DiscoveryWork {
	return (state.events.work[chain.id] ??= {
		days: 0,
		chapterDays: 0,
		xp: 0,
		chapters: [],
	})
}

function key({ entry, empire }: ClaimParams) {
	return entry.global
		? "galaxy:" + entry.id
		: entry.once
			? empire + ":" + entry.id
			: ""
}

function context({ state, body }: Pick<BodyRollParams, "state" | "body">) {
	const result = SYSTEM_TEMPLATES.contextOf({ contents: state.worlds, body })
	result.deposits = state.worlds.deposits.deposits[body] ?? []
	return result
}

function select(params: BodyRollParams) {
	const { state, empire, rng } = params
	const ai =
		ACTOR_ROSTER.isActor({ state, empire }) &&
		ACTOR_ROSTER.runsAi({ state, empire })
	const planet = context(params)
	const scope = SITUATION.context({ state, empire })
	const pool = categories
		.filter(
			(entry) =>
				(entry.shared || entry.ai === ai) &&
				!state.events.claims[key({ ...params, entry })],
		)
		.map((entry) => ({
			v: entry,
			w: CONDITIONS.weight({ weight: entry.weight, context: planet }),
		}))
		.filter(
			({ v, w }) =>
				w > 0 &&
				(!FRONTIERS.category(v.id) ||
					CONDITIONS.evaluate({
						predicate: ai ? FRONTIERS.category(v.id)!.gate : v.gate,
						context: scope,
					})) &&
				v.outcomes.some(
					(entry) =>
						!state.events.claims[key({ ...params, entry })] &&
						CONDITIONS.weight({ weight: entry.weight, context: planet }) > 0,
				),
		)
	if (!pool.length) return
	const entry = rng.weightedChoice(pool)!
	if (entry.nullChance > 0 && rng.random() < entry.nullChance) return
	const claim = key({ ...params, entry })
	if (claim) state.events.claims[claim] = true
	return entry
}

const ordinary = new Set([
	"income",
	"resource",
	"artifacts",
	"experience",
	"random-tech",
	"modifier",
])
function portable(stage: GenerateParams["row"]["stages"][number]) {
	return (
		stage.immediate.every((op) => ordinary.has(op.op)) &&
		stage.options.every((option) =>
			option.ops.every((op) => ordinary.has(op.op)),
		)
	)
}

function generate(params: GenerateParams) {
	const { row, chain, state } = params
	const stream = (purpose: string) =>
		EVENT_ROLLS.rng({ state, key: "dig-plan:" + chain.id + ":" + purpose })
	const reserved = row.stages
		.flatMap((stage, i) => (portable(stage) ? [] : [i]))
		.filter((i) => i < row.stages.length - 1)
	const survey = row.spawn === "survey"
	const pool = survey ? ARCHAEOLOGY.candidates(params) : placed
	if (!pool.length) pool.push({ site: row, weight: 1 })
	const required = (reserved.at(-1) ?? -1) + 2
	const length = survey
		? row.stages.length
		: stream("length").choice(
				pool.filter((item) => item.site.stages.length >= required),
			).site.stages.length
	const chapters = work(params).chapters
	chain.stages = length
	chain.difficulties = []
	for (let i = 0; i < length; i++) {
		const rng = stream("difficulty:" + i)
		const final = i === length - 1
		const choices = pool.flatMap(({ site, weight }) =>
			site.stages.flatMap((stage, j) => {
				if ((i === 0) !== (j === 0) || final !== (j === site.stages.length - 1))
					return []
				const prev = site.stages[j - 1]
				const value = chain.difficulties[i - 1]!
				return [
					{
						site: site.id,
						stage: j,
						weight,
						low: stage.difficultyMin,
						high: stage.difficultyMax,
						exact: site.stages.length === length && i === j,
						adjacent:
							!prev ||
							(prev.difficultyMin <= value && value <= prev.difficultyMax),
					},
				]
			}),
		)
		const neighbors = choices.filter((c) => c.adjacent)
		const same = neighbors.filter((c) => c.exact)
		const varied = (items: typeof choices) =>
			new Set(items.map((c) => c.low + ":" + c.high)).size > 1
		const group = varied(same) ? same : varied(neighbors) ? neighbors : choices
		const sample = rng.weightedChoice(group.map((v) => ({ v, w: v.weight })))!
		const level = rng.randint(sample.low, sample.high)
		chain.difficulties.push(level)
		// Keep placed unlocks and limited finales attached to their placement quota.
		if (final || reserved.includes(i)) {
			chapters.push({ site: row.id, stage: final ? row.stages.length - 1 : i })
		} else {
			const generic = choices.filter((c) =>
				portable(ARCHAEOLOGY.row({ id: c.site })!.stages[c.stage]!),
			)
			const available = generic.filter((c) => level >= c.low && level <= c.high)
			if (!generic.length) {
				chapters.push({ site: row.id, stage: i })
				continue
			}
			const award = stream("reward:" + i).weightedChoice(
				(available.length ? available : generic).map((v) => ({
					v,
					w: v.weight / (v.high - v.low + 1),
				})),
			)!

			chapters.push({ site: award.site, stage: award.stage })
		}
	}
	chain.level = chain.difficulties[0]!
}

function payout({ state, chain, rng, ops }: PayoutParams) {
	return STORY_EFFECTS.apply({
		state,
		empire: chain.empire,
		ops,
		where: { system: chain.system, body: chain.body, scientist: chain.leader },
		rng,
	})
}

function receipt(result: StoryResult) {
	const label = TEXT.words(result.detail || result.kind)
	if (result.kind === "clear-deposits") return "Deposits cleared"
	if (result.kind === "deposit")
		return (
			(result.amount > 0 ? "Deposit added - " : "Deposit removed - ") + label
		)
	if (result.kind === "site") return "New excavation site"
	if (result.kind === "project") return "Special project - " + label
	if (result.kind === "tech" || result.kind === "random-tech")
		return (
			label +
			(result.amount === 0
				? " option"
				: " +" + Math.round(result.amount * 100) + "%")
		)
	if (result.kind === "modifier") return label + " (" + result.amount + " days)"
	return (
		(result.amount === 1 ? "" : Math.round(result.amount * 100) / 100 + " ") +
		label
	)
}

function spawn(params: ChainRef) {
	const { state, chain } = params
	const ops = byId.get(chain.template)?.spawn
	if (!ops?.length) return
	const rng = EVENT_ROLLS.rng({ state, key: "on-spawn:" + chain.id })
	const results = payout({ ...params, rng, ops }).filter(
		(result) => result.kind !== "flag",
	)
	if (results.length) chain.lines.push(results.map(receipt).join(", "))
}

function resolve(params: FinishParams): StoryOp[] {
	const { state, chain, rng } = params
	if (chain.kind === "archaeology") {
		const donor = work(params).chapters[chain.step]
		const stage = ARCHAEOLOGY.row({ id: donor?.site ?? chain.template })
			?.stages[donor?.stage ?? chain.step]
		if (!stage) return []
		const options = stage.options.filter((option) => option.weight > 0)
		const selected = options.length
			? rng.weightedChoice(options.map((v) => ({ v, w: v.weight })))
			: null
		return [...stage.immediate, ...(selected?.ops ?? [])]
	}
	const category = byId.get(chain.template)
	if (!category) return []
	const planet = context({ state, body: chain.body })
	const choices = category.outcomes
		.filter(
			(entry) =>
				!state.events.claims[key({ state, empire: chain.empire, entry })],
		)
		.map((v) => ({
			v,
			w: CONDITIONS.weight({ weight: v.weight, context: planet }),
		}))
		.filter((c) => c.w > 0)
	if (!choices.length) return []
	const entry = rng.weightedChoice(choices)!
	const claim = key({ state, empire: chain.empire, entry })
	if (claim) state.events.claims[claim] = true
	return entry.ops
}

function finish(params: ChainRef) {
	const { state, chain } = params
	const job = work(params)
	const rng = EVENT_ROLLS.rng({
		state,
		key: "discovery:" + chain.id + ":" + chain.step,
	})
	const dig = chain.kind === "archaeology"
	const special = !dig && state.worlds.systems.specialOps[chain.body]?.anomaly
	const frontier = dig
		? undefined
		: FRONTIERS.category(special || chain.template)
	const ops = frontier?.ops ?? resolve({ ...params, rng })
	const results = payout({ ...params, rng, ops }).filter(
		(result) => result.kind !== "flag",
	)
	if (!dig && !frontier && !ops.length) DISTANT_STARS.resolved(params)
	const detail = results.map(receipt).join(", ")
	chain.rewards.push({
		kind: results.length ? "story" : "nothing",
		detail,
		amount: results.length,
	})
	const title = dig
		? "Chapter " + (chain.step + 1) + "/" + chain.stages
		: "Anomaly"
	chain.lines.push(
		title +
			" · Difficulty " +
			chain.level +
			" · " +
			job.chapterDays +
			" days · " +
			job.xp +
			" XP" +
			(detail ? " · " + detail : ""),
	)
	if (dig && chain.step + 1 < chain.stages) {
		chain.step++
		chain.level = chain.difficulties[chain.step]!
		chain.clues = 0
		chain.timer = digDays
		job.chapterDays = 0
		job.xp = 0
		return
	}
	chain.ship = -1
	chain.leader = -1
	EVENT_RECORDS.finish({ state, chain, outcome: "completed" })
}

export const DISCOVERY = { generate, work, select, spawn, finish }
